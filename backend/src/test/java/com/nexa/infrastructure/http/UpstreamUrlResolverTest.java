package com.nexa.infrastructure.http;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class UpstreamUrlResolverTest {

    @ParameterizedTest
    @CsvSource({
            "https://example.test, /v1/models, https://example.test/v1/models",
            "https://example.test/, /v1/models, https://example.test/v1/models",
            "https://example.test/v1, /v1/models, https://example.test/v1/models",
            "https://example.test/v1/, /v1/models, https://example.test/v1/models",
            "https://example.test/proxy/openai/v1, /v1/chat/completions, https://example.test/proxy/openai/v1/chat/completions",
            "https://example.test/proxy/openai/v1/, v1/chat/completions, https://example.test/proxy/openai/v1/chat/completions",
            "https://example.test/gemini/v1beta, /v1beta/models?key=test-key, https://example.test/gemini/v1beta/models?key=test-key",
            "https://example.test/api/paas, /v1/chat/completions, https://example.test/api/paas/v1/chat/completions"
    })
    void resolvesVersionedEndpointsWithoutDuplicatingApiVersion(
            String baseUrl, String endpoint, String expected) {
        assertEquals(expected, UpstreamUrlResolver.resolve(baseUrl, endpoint));
    }

    @Test
    void doesNotCollapseOrdinaryRepeatedPathSegments() {
        assertEquals("https://example.test/api/api/models",
                UpstreamUrlResolver.resolve("https://example.test/api", "/api/models"));
    }

    @Test
    void rejectsAbsoluteEndpoint() {
        assertThrows(IllegalArgumentException.class,
                () -> UpstreamUrlResolver.resolve(
                        "https://example.test/v1", "https://other.test/v1/models"));
    }
}
