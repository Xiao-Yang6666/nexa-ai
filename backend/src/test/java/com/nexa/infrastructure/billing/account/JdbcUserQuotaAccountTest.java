package com.nexa.infrastructure.billing.account;

import com.nexa.domain.billing.vo.Quota;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class JdbcUserQuotaAccountTest {

    @Test
    void consumptionSettlementClampsBalanceAtZero() {
        JdbcTemplate jdbcTemplate = mock(JdbcTemplate.class);
        when(jdbcTemplate.update(
                contains("quota = GREATEST(quota - ?, 0)"), eq(25L), eq(25L), eq(7L)))
                .thenReturn(1);
        JdbcUserQuotaAccount account = new JdbcUserQuotaAccount(jdbcTemplate);

        account.recordConsumption(7L, Quota.of(25L));

        verify(jdbcTemplate).update(
                contains("quota = GREATEST(quota - ?, 0)"), eq(25L), eq(25L), eq(7L));
    }
}
