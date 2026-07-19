package com.nexa.infrastructure.account.config;

import com.nexa.infrastructure.relay.auth.RelayApiKeyAuthenticationFilter;
import com.nexa.infrastructure.security.auth.JwtAuthenticationFilter;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;

class SecurityConfigCorsTest {

    @Test
    void anthropicSdkHeadersAreAllowedForBrowserClients() {
        CorsProperties properties = new CorsProperties();
        properties.setAllowedOrigins(List.of("http://localhost:3100"));
        SecurityConfig securityConfig = new SecurityConfig(
                mock(JwtAuthenticationFilter.class),
                mock(RelayApiKeyAuthenticationFilter.class),
                properties);

        CorsConfigurationSource source = securityConfig.corsConfigurationSource();
        CorsConfiguration cors = source.getCorsConfiguration(
                new MockHttpServletRequest("OPTIONS", "/v1/messages"));

        assertNotNull(cors);
        List<String> allowedHeaders = cors.getAllowedHeaders();
        assertNotNull(allowedHeaders);
        assertTrue(allowedHeaders.containsAll(List.of(
                "X-Api-Key",
                "Anthropic-Version",
                "Anthropic-Beta")));
    }
}
