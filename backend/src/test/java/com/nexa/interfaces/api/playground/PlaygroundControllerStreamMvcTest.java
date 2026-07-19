package com.nexa.interfaces.api.playground;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nexa.application.playground.RunPlaygroundChatUseCase;
import com.nexa.domain.playground.exception.PlaygroundAccessDeniedException;
import com.nexa.domain.playground.vo.CredentialKind;
import com.nexa.domain.playground.vo.PlaygroundResult;
import com.nexa.domain.security.rbac.ActorRole;
import com.nexa.domain.security.rbac.AuthenticatedActor;
import com.nexa.interfaces.security.annotation.CurrentActor;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.MethodParameter;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.support.WebDataBinderFactory;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;

import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class PlaygroundControllerStreamMvcTest {

    private RunPlaygroundChatUseCase useCase;
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        useCase = mock(RunPlaygroundChatUseCase.class);
        PlaygroundController controller = new PlaygroundController(useCase, new ObjectMapper());
        mockMvc = MockMvcBuilders.standaloneSetup(controller)
                .setControllerAdvice(new PlaygroundExceptionHandler())
                .setCustomArgumentResolvers(new StubActorResolver())
                .build();
    }

    @Test
    void streamRequestWritesSseDirectlyThroughServletResponse() throws Exception {
        doAnswer(invocation -> {
            OutputStream sink = invocation.getArgument(6);
            sink.write("data: {\"id\":\"chunk-1\"}\n\n".getBytes(StandardCharsets.UTF_8));
            sink.write("data: [DONE]\n\n".getBytes(StandardCharsets.UTF_8));
            return null;
        }).when(useCase).executeStream(anyLong(), anyString(), anyString(), eq(true),
                eq(CredentialKind.SESSION), any(), any(OutputStream.class));

        String body = "{\"model\":\"gpt-test\",\"messages\":[{\"role\":\"user\",\"content\":\"hi\"}],\"stream\":true}";
        mockMvc.perform(post("/pg/chat/completions")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.TEXT_EVENT_STREAM))
                .andExpect(content().string(org.hamcrest.Matchers.containsString("data: [DONE]")));

        verify(useCase).executeStream(eq(7L), eq("alice"), eq("gpt-test"), eq(true),
                eq(CredentialKind.SESSION), any(), any(OutputStream.class));
        verify(useCase, never()).execute(anyLong(), anyString(), anyString(), anyBoolean(), any(), any());
    }

    @Test
    void nonStreamRequestStillReturnsJson() throws Exception {
        when(useCase.execute(anyLong(), anyString(), anyString(), eq(true),
                eq(CredentialKind.SESSION), any())).thenReturn(
                PlaygroundResult.json(200, "{\"ok\":true}".getBytes(StandardCharsets.UTF_8)));

        String body = "{\"model\":\"gpt-test\",\"messages\":[{\"role\":\"user\",\"content\":\"hi\"}]}";
        mockMvc.perform(post("/pg/chat/completions")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(content().string("{\"ok\":true}"));
    }

    @Test
    void streamRequestStillRejectsAccessTokenBeforeRelayOutput() throws Exception {
        doThrow(new PlaygroundAccessDeniedException()).when(useCase).executeStream(
                anyLong(), anyString(), anyString(), eq(true), eq(CredentialKind.ACCESS_TOKEN),
                any(), any(OutputStream.class));

        String body = "{\"model\":\"gpt-test\",\"messages\":[{\"role\":\"user\",\"content\":\"hi\"}],\"stream\":true}";
        mockMvc.perform(post("/pg/chat/completions")
                        .header("Authorization", "Bearer sk-test")
                        .accept(MediaType.TEXT_EVENT_STREAM)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(content().string(org.hamcrest.Matchers.containsString("ACCESS_DENIED")));
    }

    private static final class StubActorResolver implements HandlerMethodArgumentResolver {
        @Override
        public boolean supportsParameter(MethodParameter parameter) {
            return parameter.hasParameterAnnotation(CurrentActor.class)
                    && AuthenticatedActor.class.isAssignableFrom(parameter.getParameterType());
        }

        @Override
        public Object resolveArgument(MethodParameter parameter, ModelAndViewContainer mavContainer,
                                      NativeWebRequest webRequest, WebDataBinderFactory binderFactory) {
            return new AuthenticatedActor(7L, "alice", ActorRole.COMMON);
        }
    }
}
