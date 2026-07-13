package com.nexa.infrastructure.security.auth;

import com.nexa.application.security.port.TokenPrincipalResolver;
import com.nexa.domain.security.exception.AuthenticationRequiredException;
import com.nexa.domain.security.rbac.AuthenticatedActor;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Set;
import java.util.Optional;

/**
 * JWT 鉴权过滤器（基础设施层 / Web 适配）——三级鉴权的统一身份解析入口。
 *
 * <p>职责：在 Spring Security 过滤链中，对每个请求<b>解析操作者身份并注入 {@code SecurityContext}</b>。
 * 凭据来源（按优先级）：
 * <ol>
 *   <li>{@code Authorization: Bearer <jwt>}（登录签发的 access token，无状态）；</li>
 *   <li>{@code session} cookie（对齐 openapi sessionAuth/adminAuth/rootAuth 的 cookie 会话凭据，
 *       本切片同样承载 JWT 紧凑串，统一解析）。</li>
 * </ol>
 * 解析成功 → 放入 {@link ActorAuthenticationToken}（authenticated），后续路径鉴权与方法级权限注解据此判定。</p>
 *
 * <p>三级语义落地说明：本过滤器只负责<b>「你是谁 + 你什么角色」</b>（身份注入）。粗粒度的
 * UserAuth/AdminAuth/RootAuth <b>级别门槛</b>由两道协同实现：① {@code SecurityConfig} 按路径前缀
 * （/api/user/** vs 管理端/root 端点）配置最低 {@code hasRole}；② 方法级 {@code @RequireRole(level)}
 * 注解在 controller 方法上做就近、细粒度判定（见 interfaces 层注解 + 拦截器）。身份与授权分离，符合
 * 单一职责（backend-engineer §3.4）。</p>
 *
 * <p>错误处理：显式 Bearer 凭据非法时就地返回 401；浏览器 session cookie 过期时清除旧 cookie 并按
 * 匿名请求继续，让登录/注册等公开端点能够签发新会话，受保护端点仍由后续授权层返回 401。</p>
 */
@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    /** Bearer 前缀。 */
    private static final String BEARER_PREFIX = "Bearer ";

    /** 会话凭据 cookie 名（对齐 openapi securitySchemes 的 {@code name: session}）。 */
    private static final String SESSION_COOKIE = "session";

    /** 这两个端点的 Bearer 凭据是 Nexa API Key，由控制器按 tokenReadAuth 解析，不是会话 JWT。 */
    private static final Set<String> TOKEN_READ_PATHS = Set.of(
            "/api/usage/token",
            "/api/log/token");

    private final TokenPrincipalResolver principalResolver;

    /**
     * @param principalResolver 令牌主体解析端口（基础设施注入 JWT 实现）
     */
    public JwtAuthenticationFilter(TokenPrincipalResolver principalResolver) {
        this.principalResolver = principalResolver;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return TOKEN_READ_PATHS.contains(request.getServletPath());
    }

    /**
     * {@inheritDoc}
     *
     * <p>解析凭据→注入 SecurityContext→放行；非法凭据就地 401。</p>
     */
    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        String bearerCredential = extractBearerCredential(request);
        String credential = bearerCredential != null ? bearerCredential : extractSessionCredential(request);

        // 已有认证（如被其他机制设置）则不覆盖；仅在空位上尝试注入，避免重复解析。
        if (credential != null && SecurityContextHolder.getContext().getAuthentication() == null) {
            try {
                Optional<AuthenticatedActor> actor = principalResolver.resolve(credential);
                actor.ifPresent(a -> {
                    ActorAuthenticationToken token = new ActorAuthenticationToken(a);
                    token.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(token);
                });
            } catch (AuthenticationRequiredException e) {
                SecurityContextHolder.clearContext();
                if (bearerCredential != null) {
                    // 显式 API 凭据非法：立即拒绝，不能静默降级成匿名。
                    writeUnauthorized(response, e.getMessage());
                    return;
                }
                // 浏览器旧会话失效：主动清 cookie，让公开登录端点能够覆盖签发新会话。
                expireSessionCookie(response);
            }
        }

        filterChain.doFilter(request, response);
    }

    /**
     * 从请求提取原始凭据：优先 Authorization Bearer，回退 session cookie。
     *
     * @param request HTTP 请求
     * @return 凭据紧凑串；均无则 null
     */
    private String extractBearerCredential(HttpServletRequest request) {
        String authz = request.getHeader("Authorization");
        if (authz != null && authz.startsWith(BEARER_PREFIX)) {
            String token = authz.substring(BEARER_PREFIX.length()).trim();
            if (!token.isEmpty()) {
                return token;
            }
        }
        return null;
    }

    private String extractSessionCredential(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies != null) {
            for (Cookie c : cookies) {
                if (SESSION_COOKIE.equals(c.getName()) && c.getValue() != null && !c.getValue().isBlank()) {
                    return c.getValue();
                }
            }
        }
        return null;
    }

    private void expireSessionCookie(HttpServletResponse response) {
        response.addHeader("Set-Cookie",
                SESSION_COOKIE + "=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax");
    }

    /**
     * 就地写 401 错误信封（对齐全站 {@code ApiResponse} 的 {@code {success:false,message}} 结构）。
     *
     * <p>不引入 ApiResponse 类型依赖（过滤器在 Spring MVC 消息转换器之前），手写最小 JSON；
     * message 用稳定通用提示，不回显令牌细节。</p>
     *
     * @param response HTTP 响应
     * @param message  稳定提示
     * @throws IOException 写出失败
     */
    private void writeUnauthorized(HttpServletResponse response, String message) throws IOException {
        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        response.setContentType("application/json;charset=UTF-8");
        String safe = message == null ? "authentication required" : message.replace("\"", "'");
        response.getWriter().write("{\"success\":false,\"message\":\"" + safe + "\",\"data\":null}");
    }
}
