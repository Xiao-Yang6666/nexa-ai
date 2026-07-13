package com.nexa.domain.relay.port;

import com.nexa.domain.relay.exception.InvalidRelayParameterException;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class SelectedAccountTest {

    @ParameterizedTest
    @CsvSource({
            "openai, https://api.openai.com",
            "anthropic, https://api.anthropic.com",
            "deepseek, https://api.deepseek.com",
            "moonshot, https://api.moonshot.cn",
            "mistral, https://api.mistral.ai",
            "zhipu, https://open.bigmodel.cn/api/paas",
            "minimax, https://api.minimax.chat",
            "google, https://generativelanguage.googleapis.com"
    })
    void fallsBackToDefaultBaseUrlForKnownPlatform(String platform, String expectedBaseUrl) {
        assertEquals(expectedBaseUrl, account(platform, null).resolvedBaseUrl());
    }

    @ParameterizedTest
    @ValueSource(strings = {"custom", "unknown-provider"})
    void rejectsMissingBaseUrlForCustomOrUnknownPlatform(String platform) {
        assertThrows(InvalidRelayParameterException.class,
                () -> account(platform, "  ").resolvedBaseUrl());
    }

    private static SelectedAccount account(String platform, String baseUrl) {
        return new SelectedAccount(
                1L,
                "{\"key\":\"sk-test\"}",
                baseUrl,
                platform,
                BigDecimal.ONE,
                null,
                null,
                null,
                1);
    }
}
