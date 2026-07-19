package com.nexa.infrastructure.playground.relay;

import com.nexa.application.relay.RelayForwardUseCase;
import com.nexa.application.relay.result.RelayAuthContext;
import com.nexa.application.relay.result.RelayForwardResult;
import com.nexa.domain.playground.vo.PlaygroundResult;
import com.nexa.domain.playground.vo.TempTokenContext;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.io.ByteArrayOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.same;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class RelayBridgePlaygroundAdapterTest {

    private static final String PATH = "/v1/chat/completions";

    @Test
    void nonStreamingRequestDelegatesToRelayWithPlaygroundIdentity() {
        RelayForwardUseCase relay = mock(RelayForwardUseCase.class);
        RelayBridgePlaygroundAdapter adapter = new RelayBridgePlaygroundAdapter(relay);
        TempTokenContext context = TempTokenContext.forUser(17L, "pro");
        byte[] request = "{\"model\":\"gpt-test\"}".getBytes(StandardCharsets.UTF_8);
        byte[] response = "{\"ok\":true}".getBytes(StandardCharsets.UTF_8);
        when(relay.forward(eq(PATH), same(request), any())).thenReturn(
                new RelayForwardResult(201, Map.of("Content-Type", List.of("application/json")), response));

        PlaygroundResult result = adapter.forwardChatCompletion(context, "alice", request);

        assertEquals(201, result.status());
        assertEquals("application/json", result.contentType());
        assertArrayEquals(response, result.body());
        ArgumentCaptor<RelayAuthContext> auth = ArgumentCaptor.forClass(RelayAuthContext.class);
        verify(relay).forward(eq(PATH), same(request), auth.capture());
        assertPlaygroundIdentity(auth.getValue());
    }

    @Test
    void streamingRequestDelegatesDirectlyToRelaySink() {
        RelayForwardUseCase relay = mock(RelayForwardUseCase.class);
        RelayBridgePlaygroundAdapter adapter = new RelayBridgePlaygroundAdapter(relay);
        TempTokenContext context = TempTokenContext.forUser(17L, "pro");
        byte[] request = "{\"model\":\"gpt-test\",\"stream\":true}".getBytes(StandardCharsets.UTF_8);
        ByteArrayOutputStream sink = new ByteArrayOutputStream();
        doAnswer(invocation -> {
            OutputStream output = invocation.getArgument(3);
            output.write("data: [DONE]\n\n".getBytes(StandardCharsets.UTF_8));
            return null;
        }).when(relay).forwardStream(eq(PATH), same(request), any(), same(sink));

        adapter.forwardChatCompletionStream(context, "alice", request, sink);

        assertEquals("data: [DONE]\n\n", sink.toString(StandardCharsets.UTF_8));
        ArgumentCaptor<RelayAuthContext> auth = ArgumentCaptor.forClass(RelayAuthContext.class);
        verify(relay).forwardStream(eq(PATH), same(request), auth.capture(), same(sink));
        assertPlaygroundIdentity(auth.getValue());
    }

    private void assertPlaygroundIdentity(RelayAuthContext auth) {
        assertEquals(17L, auth.userId());
        assertEquals("alice", auth.username());
        assertEquals("pro", auth.group());
        assertNull(auth.tokenId());
        assertEquals("playground-pro", auth.tokenName());
    }
}
