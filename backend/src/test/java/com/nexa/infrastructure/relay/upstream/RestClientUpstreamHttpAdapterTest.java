package com.nexa.infrastructure.relay.upstream;

import com.nexa.domain.relay.port.UpstreamHttpPort.UpstreamStreamHandler;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class RestClientUpstreamHttpAdapterTest {

    @Test
    void stopsAtOpenAiDoneWithoutWaitingForSocketEof() throws IOException {
        String payload = "data: {\"choices\":[]}\n\ndata: [DONE]\n";
        TerminalGuardInputStream input = new TerminalGuardInputStream(payload);
        CapturingHandler handler = new CapturingHandler("[DONE]");

        RestClientUpstreamHttpAdapter.streamByEvent(input, handler);

        assertEquals(2, handler.chunks.size());
        assertTrue(handler.chunks.get(1).contains("data: [DONE]"));
    }

    @Test
    void supportsCrLfBoundariesAndStopsAtProtocolTerminalEvent() throws IOException {
        String payload = "data: {\"type\":\"content_block_delta\"}\r\n\r\n"
                + "event: message_stop\r\ndata: {\"type\":\"message_stop\"}\r\n\r\n";
        TerminalGuardInputStream input = new TerminalGuardInputStream(payload);
        CapturingHandler handler = new CapturingHandler("message_stop");

        RestClientUpstreamHttpAdapter.streamByEvent(input, handler);

        assertEquals(2, handler.chunks.size());
        assertTrue(handler.chunks.get(1).contains("event: message_stop"));
    }

    private static final class CapturingHandler implements UpstreamStreamHandler {
        private final String terminalMarker;
        private final List<String> chunks = new ArrayList<>();
        private boolean terminal;

        private CapturingHandler(String terminalMarker) {
            this.terminalMarker = terminalMarker;
        }

        @Override
        public void onChunk(byte[] rawChunk) {
            String chunk = new String(rawChunk, StandardCharsets.UTF_8);
            chunks.add(chunk);
            terminal = chunk.contains(terminalMarker);
        }

        @Override
        public boolean isTerminal() {
            return terminal;
        }

        @Override
        public void onComplete(int statusCode) {
        }

        @Override
        public void onError(int statusCode, byte[] rawBody) {
        }
    }

    /** Fails immediately if the transport reads again after receiving a terminal SSE event. */
    private static final class TerminalGuardInputStream extends InputStream {
        private final byte[] payload;
        private boolean supplied;

        private TerminalGuardInputStream(String payload) {
            this.payload = payload.getBytes(StandardCharsets.UTF_8);
        }

        @Override
        public int read(byte[] bytes, int offset, int length) {
            if (supplied) {
                throw new AssertionError("stream read continued after terminal SSE event");
            }
            int count = Math.min(length, payload.length);
            System.arraycopy(payload, 0, bytes, offset, count);
            supplied = true;
            return count;
        }

        @Override
        public int read() {
            if (supplied) {
                throw new AssertionError("stream read continued after terminal SSE event");
            }
            supplied = true;
            return payload.length == 0 ? -1 : payload[0] & 0xff;
        }
    }
}
