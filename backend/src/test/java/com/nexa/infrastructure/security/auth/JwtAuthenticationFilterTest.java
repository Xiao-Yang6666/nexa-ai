package com.nexa.infrastructure.security.auth;

import com.nexa.application.security.port.TokenPrincipalResolver;
import com.nexa.domain.security.exception.AuthenticationRequiredException;
import com.nexa.domain.security.rbac.ActorRole;
import com.nexa.domain.security.rbac.AuthenticatedActor;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.Optional;
import java.util.concurrent.atomic.AtomicBoolean;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class JwtAuthenticationFilterTest {

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void expiredSessionCookieIsClearedAndRequestContinuesAnonymously() throws Exception {
        TokenPrincipalResolver resolver = mock(TokenPrincipalResolver.class);
        when(resolver.resolve("stale-session"))
                .thenThrow(new AuthenticationRequiredException("invalid or expired credential"));
        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(resolver);
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/user/login");
        request.setCookies(new Cookie("session", "stale-session"));
        MockHttpServletResponse response = new MockHttpServletResponse();
        AtomicBoolean continued = new AtomicBoolean();

        filter.doFilterInternal(request, response, (req, res) -> continued.set(true));

        assertTrue(continued.get());
        assertEquals(200, response.getStatus());
        assertTrue(response.getHeader("Set-Cookie").contains("Max-Age=0"));
        assertNull(SecurityContextHolder.getContext().getAuthentication());
    }

    @Test
    void invalidBearerCredentialIsRejectedImmediately() throws Exception {
        TokenPrincipalResolver resolver = mock(TokenPrincipalResolver.class);
        when(resolver.resolve("bad-bearer"))
                .thenThrow(new AuthenticationRequiredException("invalid or expired credential"));
        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(resolver);
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/user/self");
        request.addHeader("Authorization", "Bearer bad-bearer");
        MockHttpServletResponse response = new MockHttpServletResponse();
        AtomicBoolean continued = new AtomicBoolean();

        filter.doFilterInternal(request, response, (req, res) -> continued.set(true));

        assertEquals(401, response.getStatus());
        assertTrue(!continued.get());
    }

    @Test
    void tokenReadEndpointsDoNotParseApiKeysAsJwt() throws Exception {
        TokenPrincipalResolver resolver = mock(TokenPrincipalResolver.class);
        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(resolver);

        for (String path : java.util.List.of("/api/usage/token", "/api/log/token")) {
            MockHttpServletRequest request = new MockHttpServletRequest("GET", path);
            request.setServletPath(path);
            request.addHeader("Authorization", "Bearer nexa-api-key");
            MockHttpServletResponse response = new MockHttpServletResponse();
            AtomicBoolean continued = new AtomicBoolean();

            filter.doFilter(request, response, (req, res) -> continued.set(true));

            assertTrue(continued.get());
            assertEquals(200, response.getStatus());
        }
        verifyNoInteractions(resolver);
    }

    @Test
    void validSessionCookiePopulatesSecurityContext() throws Exception {
        TokenPrincipalResolver resolver = mock(TokenPrincipalResolver.class);
        AuthenticatedActor actor = new AuthenticatedActor(1L, "root", ActorRole.ROOT);
        when(resolver.resolve("valid-session")).thenReturn(Optional.of(actor));
        JwtAuthenticationFilter filter = new JwtAuthenticationFilter(resolver);
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/user/self");
        request.setCookies(new Cookie("session", "valid-session"));
        MockHttpServletResponse response = new MockHttpServletResponse();
        AtomicBoolean continued = new AtomicBoolean();

        filter.doFilterInternal(request, response, (req, res) -> continued.set(true));

        assertTrue(continued.get());
        assertTrue(SecurityContextHolder.getContext().getAuthentication().isAuthenticated());
    }
}
