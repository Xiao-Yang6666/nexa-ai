package com.nexa.infrastructure.account.provider.persistence;

import com.nexa.domain.account.provider.model.Account;
import com.nexa.domain.account.provider.vo.AccountGroupRef;
import com.nexa.infrastructure.account.provider.persistence.mapper.AccountAbilityMapper;
import com.nexa.infrastructure.account.provider.persistence.mapper.AccountGroupMapper;
import com.nexa.infrastructure.account.provider.persistence.mapper.AccountMapper;
import com.nexa.infrastructure.account.provider.persistence.po.AccountGroupPO;
import com.nexa.infrastructure.account.provider.persistence.po.AccountPO;
import com.nexa.domain.security.crypto.FieldEncryptor;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@DisplayName("AccountRepositoryImpl account group scheduling")
class AccountRepositoryImplTest {

    @Test
    @DisplayName("group/model/status are filtered with stable priority order and fixed query count")
    void ordersByGroupPriorityAndFiltersModelAndStatus() {
        AccountMapper accountMapper = mock(AccountMapper.class);
        AccountGroupMapper groupMapper = mock(AccountGroupMapper.class);
        AccountAbilityMapper abilityMapper = mock(AccountAbilityMapper.class);
        FieldEncryptor fieldEncryptor = mock(FieldEncryptor.class);
        AccountRepositoryImpl repository = new AccountRepositoryImpl(
                accountMapper, groupMapper, abilityMapper, fieldEncryptor);

        Account lowGroupPriority = account(1L, "low-group-priority", 5, "m1");
        Account highGroupPriority = account(2L, "high-group-priority", 90, "m1");
        Account unsupported = account(3L, "unsupported", 1, "m10");
        Account unavailable = account(4L, "unavailable", 1, "m1");
        unavailable.markRateLimited(Instant.now().getEpochSecond() + 60);

        AccountGroupPO lowRef = new AccountGroupPO(1L, "default", 80);
        AccountGroupPO highRef = new AccountGroupPO(2L, "default", 10);
        AccountGroupPO unsupportedRef = new AccountGroupPO(3L, "default", 1);
        AccountGroupPO unavailableRef = new AccountGroupPO(4L, "default", 2);

        List<AccountGroupPO> groupRefs =
                List.of(lowRef, highRef, unsupportedRef, unavailableRef);
        when(groupMapper.selectList(any())).thenReturn(groupRefs, groupRefs);
        when(accountMapper.selectList(any())).thenReturn(List.of(
                AccountPO.of(lowGroupPriority, null),
                AccountPO.of(highGroupPriority, null),
                AccountPO.of(unsupported, null),
                AccountPO.of(unavailable, null)));

        List<Account> result = repository.findSchedulableByGroupAndModel(
                "default", "m1", Instant.now().getEpochSecond());

        assertEquals(List.of(2L, 1L), result.stream().map(Account::id).toList());
        verify(groupMapper, times(2)).selectList(any());
        verify(accountMapper, times(1)).selectList(any());
        verify(accountMapper, never()).selectById(any());
    }

    private static Account account(long id, String name, int accountPriority, String models) {
        Account account = Account.create(
                name, "openai", "api_key", "{\"key\":\"test\"}",
                null, null, accountPriority, null, null, null,
                null, null, null, null, models,
                List.of(AccountGroupRef.of("default", 50)));
        account.assignId(id);
        return account;
    }
}
