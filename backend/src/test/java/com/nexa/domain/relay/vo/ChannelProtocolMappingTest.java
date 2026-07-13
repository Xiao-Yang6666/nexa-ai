package com.nexa.domain.relay.vo;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class ChannelProtocolMappingTest {

    @Test
    void preservesOpenAiNativeEndpointFormatsForOpenAiAccounts() {
        assertEquals(ProtocolFormat.OPENAI_RESPONSES,
                ChannelProtocolMapping.protocolOfPlatform("openai", ProtocolFormat.OPENAI_RESPONSES));
        assertEquals(ProtocolFormat.OPENAI_RESPONSES_COMPACTION,
                ChannelProtocolMapping.protocolOfPlatform("azure-openai",
                        ProtocolFormat.OPENAI_RESPONSES_COMPACTION));
        assertEquals(ProtocolFormat.EMBEDDING,
                ChannelProtocolMapping.protocolOfPlatform("openai", ProtocolFormat.EMBEDDING));
    }

    @Test
    void stillConvertsBetweenOpenAiAndClaudeChatProtocols() {
        assertEquals(ProtocolFormat.CLAUDE,
                ChannelProtocolMapping.protocolOfPlatform("anthropic", ProtocolFormat.OPENAI));
        assertEquals(ProtocolFormat.OPENAI,
                ChannelProtocolMapping.protocolOfPlatform("openai", ProtocolFormat.CLAUDE));
    }
}
