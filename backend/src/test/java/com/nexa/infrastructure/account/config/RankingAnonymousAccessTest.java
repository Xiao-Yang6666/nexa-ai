package com.nexa.infrastructure.account.config;

import com.nexa.application.log.QueryRankingUseCase;
import com.nexa.application.security.port.CurrentActorProvider;
import com.nexa.infrastructure.relay.auth.RelayApiKeyAuthenticationFilter;
import com.nexa.infrastructure.security.auth.JwtAuthenticationFilter;
import com.nexa.infrastructure.security.web.HttpsEnforcementFilter;
import com.nexa.interfaces.api.log.RankingController;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** 公开排行榜必须穿过真实 SecurityFilterChain，且无需任何 session/JWT。 */
@WebMvcTest(controllers = RankingController.class)
@Import(SecurityConfig.class)
class RankingAnonymousAccessTest {

    @Autowired
    private MockMvc mockMvc;

    @MockBean
    private QueryRankingUseCase queryRankingUseCase;

    @MockBean
    private JwtAuthenticationFilter jwtAuthenticationFilter;

    @MockBean
    private RelayApiKeyAuthenticationFilter relayApiKeyAuthenticationFilter;

    @MockBean
    private CorsProperties corsProperties;

    @MockBean
    private HttpsEnforcementFilter httpsEnforcementFilter;

    @MockBean
    private CurrentActorProvider currentActorProvider;

    @BeforeEach
    void setUp() throws Exception {
        when(corsProperties.getAllowedOrigins()).thenReturn(List.of("http://localhost:3100"));
        when(queryRankingUseCase.query(any())).thenReturn(List.of());

        doAnswer(invocation -> {
            FilterChain chain = invocation.getArgument(2);
            chain.doFilter(invocation.getArgument(0), invocation.getArgument(1));
            return null;
        }).when(relayApiKeyAuthenticationFilter).doFilter(any(), any(), any());
        doAnswer(invocation -> {
            FilterChain chain = invocation.getArgument(2);
            chain.doFilter(invocation.getArgument(0), invocation.getArgument(1));
            return null;
        }).when(jwtAuthenticationFilter).doFilter(any(), any(), any());
        doAnswer(invocation -> {
            FilterChain chain = invocation.getArgument(2);
            chain.doFilter(invocation.getArgument(0), invocation.getArgument(1));
            return null;
        }).when(httpsEnforcementFilter).doFilter(any(), any(), any());
    }

    @ParameterizedTest
    @ValueSource(strings = {"week", "month"})
    void anonymousUserCanReadPublicRankingPeriods(String period) throws Exception {
        mockMvc.perform(get("/api/rankings").queryParam("period", period))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data").isArray());
    }
}
