package com.nexa.application.oauthprovider;

import com.nexa.application.oauthprovider.command.SaveCustomOAuthProviderCommand;
import com.nexa.application.oauthprovider.port.OidcDiscoveryClient;
import com.nexa.domain.oauthprovider.exception.CustomOAuthProviderNotFoundException;
import com.nexa.domain.oauthprovider.exception.InvalidCustomOAuthProviderException;
import com.nexa.domain.oauthprovider.model.CustomOAuthProvider;
import com.nexa.domain.oauthprovider.repository.CustomOAuthProviderRepository;
import com.nexa.domain.oauthprovider.vo.OAuthEndpoints;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * 自定义 OAuth provider 应用服务（F-1023 discovery / F-1024 CRUD，RootAuth）。
 *
 * <p>合并自原 {@code FetchOidcDiscoveryUseCase} + {@code ManageCustomOAuthProviderUseCase}：同属自定义
 * provider 配置闭环（拉取 discovery 辅助配置 + provider 本体增删改查），按内聚度归一为单一服务。
 * 业务不变量（字段校验、端点合法、密钥保留语义）全在 domain，本类只编排（backend-engineer §2.1）。
 * 对齐 openapi {@code /api/custom-oauth-provider*}。</p>
 */
@Service
public class CustomOAuthProviderService {

    private final OidcDiscoveryClient discoveryClient;
    private final CustomOAuthProviderRepository repository;

    /**
     * @param discoveryClient OIDC discovery 拉取端口（基础设施实现）
     * @param repository      自定义 provider 仓储（domain 接口）
     */
    public CustomOAuthProviderService(OidcDiscoveryClient discoveryClient,
                                      CustomOAuthProviderRepository repository) {
        this.discoveryClient = discoveryClient;
        this.repository = repository;
    }

    /**
     * 按 issuer 拉取 discovery 端点（F-1023 POST /discovery）。
     *
     * @param issuer OIDC issuer 基址
     * @return 归一化的端点三元组
     * @throws InvalidCustomOAuthProviderException issuer 为空 / 非法
     */
    public OAuthEndpoints fetchDiscovery(String issuer) {
        String v = issuer == null ? null : issuer.trim();
        if (v == null || v.isEmpty()) {
            throw new InvalidCustomOAuthProviderException("issuer must not be blank");
        }
        if (!(v.startsWith("http://") || v.startsWith("https://"))) {
            throw new InvalidCustomOAuthProviderException("issuer must be an http(s) URL");
        }
        // 拉取失败（网络/解析/缺字段）在 client 内 wrap 带 issuer 上下文抛出，不在此吞错。
        return discoveryClient.fetch(v);
    }

    /**
     * 创建或更新 provider（F-1024 POST/PUT）。
     *
     * <p>{@code command.id()} 为空走创建（聚合 {@code create} 校验全字段、secret 必填）；非空走更新
     * （先按 id 取出聚合，调 {@code update} 应用新配置，secret 可空=保留原值）。端点三元组由
     * {@link OAuthEndpoints} 值对象校验。name 唯一冲突由仓储实现兜底翻译。</p>
     *
     * @param command 保存命令
     * @return 持久化后的 provider（创建含新 id）
     * @throws CustomOAuthProviderNotFoundException 更新时目标 id 不存在
     */
    @Transactional
    public CustomOAuthProvider save(SaveCustomOAuthProviderCommand command) {
        OAuthEndpoints endpoints = OAuthEndpoints.of(
                command.authorizationEndpoint(),
                command.tokenEndpoint(),
                command.userinfoEndpoint());

        if (command.id() == null) {
            // —— 创建 ——（secret 必填，由聚合校验非空）
            CustomOAuthProvider created = CustomOAuthProvider.create(
                    command.name(), command.clientId(), command.clientSecret(), endpoints, command.scopes());
            // 创建命令的 enabled 默认遵循聚合（创建即启用）；若显式停用，立刻应用一次 update 落地启用态。
            if (!command.enabled()) {
                created.update(command.name(), command.clientId(), null, endpoints, command.scopes(), false);
            }
            return repository.save(created);
        }

        // —— 更新 ——（先取出再充血更新；secret 空=保留原值）
        CustomOAuthProvider existing = repository.findById(command.id())
                .orElseThrow(() -> new CustomOAuthProviderNotFoundException(String.valueOf(command.id())));
        existing.update(command.name(), command.clientId(), command.clientSecret(),
                endpoints, command.scopes(), command.enabled());
        return repository.save(existing);
    }

    /**
     * 列出全部 provider（F-1024 GET）。
     *
     * @return provider 列表（只读）
     */
    @Transactional(readOnly = true)
    public List<CustomOAuthProvider> list() {
        return repository.findAll();
    }

    /**
     * 删除 provider（F-1024 DELETE）。
     *
     * <p>幂等友好：先确认存在再删（不存在抛 404，避免静默成功掩盖误操作）。删除后该 provider 的
     * 已有绑定不再能登录（绑定记录残留由后续清理策略处理，本切片只删 provider 配置本身）。</p>
     *
     * @param id provider 主键
     * @throws CustomOAuthProviderNotFoundException 目标不存在
     */
    @Transactional
    public void delete(long id) {
        repository.findById(id)
                .orElseThrow(() -> new CustomOAuthProviderNotFoundException(String.valueOf(id)));
        repository.deleteById(id);
    }
}
