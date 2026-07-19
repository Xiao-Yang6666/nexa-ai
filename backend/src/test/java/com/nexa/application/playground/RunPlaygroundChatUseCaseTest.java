package com.nexa.application.playground;

import com.nexa.application.modelgroup.ResolveAccessibleModelGroupsUseCase;
import com.nexa.application.playground.port.PlaygroundRelayPort;
import com.nexa.domain.modelgroup.model.ModelGroup;
import com.nexa.domain.modelgroup.vo.AccessPolicy;
import com.nexa.domain.modelgroup.vo.ModelGroupStatus;
import com.nexa.domain.modelgroup.vo.ModelNames;
import com.nexa.domain.playground.exception.InvalidPlaygroundRequestException;
import com.nexa.domain.playground.exception.PlaygroundAccessDeniedException;
import com.nexa.domain.playground.vo.CredentialKind;
import com.nexa.domain.playground.vo.PlaygroundResult;
import com.nexa.domain.playground.vo.TempTokenContext;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.same;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class RunPlaygroundChatUseCaseTest {

    private PlaygroundRelayPort relayPort;
    private ResolveAccessibleModelGroupsUseCase accessibleGroups;
    private RunPlaygroundChatUseCase useCase;

    @BeforeEach
    void setUp() {
        relayPort = mock(PlaygroundRelayPort.class);
        accessibleGroups = mock(ResolveAccessibleModelGroupsUseCase.class);
        useCase = new RunPlaygroundChatUseCase(relayPort, accessibleGroups);
    }

    @Test
    void publicAccessibleModelUsesResolvedGroupAndSessionIdentity() {
        when(accessibleGroups.resolve(7L, 0L, null)).thenReturn(List.of(group(1L, "public", "gpt-test")));
        byte[] body = "{\"model\":\"gpt-test\"}".getBytes(StandardCharsets.UTF_8);
        PlaygroundResult expected = PlaygroundResult.json(200, "{}".getBytes(StandardCharsets.UTF_8));
        when(relayPort.forwardChatCompletion(any(), eq("alice"), same(body))).thenReturn(expected);

        PlaygroundResult actual = useCase.execute(
                7L, "alice", "gpt-test", true, CredentialKind.SESSION, body);

        assertSame(expected, actual);
        verify(relayPort).forwardChatCompletion(
                eq(TempTokenContext.forUser(7L, "public")), eq("alice"), same(body));
    }

    @Test
    void userCannotCallModelOutsideAllAccessibleGroups() {
        when(accessibleGroups.resolve(7L, 0L, null)).thenReturn(List.of(group(1L, "public", "gpt-public")));
        byte[] body = "{\"model\":\"private-only\"}".getBytes(StandardCharsets.UTF_8);

        assertThrows(InvalidPlaygroundRequestException.class, () -> useCase.execute(
                7L, "alice", "private-only", true, CredentialKind.SESSION, body));

        verifyNoInteractions(relayPort);
    }

    @Test
    void streamingRequestUsesAuthorizedPrivateGroup() {
        when(accessibleGroups.resolve(7L, 0L, null)).thenReturn(List.of(group(2L, "team", "claude-test")));
        byte[] body = "{\"model\":\"claude-test\",\"stream\":true}".getBytes(StandardCharsets.UTF_8);
        ByteArrayOutputStream sink = new ByteArrayOutputStream();

        useCase.executeStream(
                7L, "alice", "claude-test", true, CredentialKind.SESSION, body, sink);

        verify(relayPort).forwardChatCompletionStream(
                eq(TempTokenContext.forUser(7L, "team")), eq("alice"), same(body), same(sink));
        verify(relayPort, never()).forwardChatCompletion(any(), any(), any());
    }

    @Test
    void accessTokenIsRejectedBeforeResolvingGroupsOrCallingRelay() {
        byte[] body = "{\"model\":\"gpt-test\"}".getBytes(StandardCharsets.UTF_8);

        assertThrows(PlaygroundAccessDeniedException.class, () -> useCase.execute(
                7L, "alice", "gpt-test", true, CredentialKind.ACCESS_TOKEN, body));

        verifyNoInteractions(accessibleGroups, relayPort);
    }

    private ModelGroup group(long id, String code, String model) {
        return ModelGroup.builder()
                .id(id)
                .name(code)
                .code(code)
                .basePriceRatio(BigDecimal.ONE)
                .models(ModelNames.of(List.of(model)))
                .accessPolicy(AccessPolicy.PUBLIC)
                .status(ModelGroupStatus.ENABLED)
                .createdTime(1L)
                .updatedTime(1L)
                .build();
    }
}
