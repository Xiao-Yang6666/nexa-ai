package com.nexa.infrastructure.account.provider.persistence;

import com.nexa.domain.account.provider.model.Account;
import com.nexa.domain.security.crypto.FieldEncryptor;
import com.nexa.infrastructure.account.provider.persistence.mapper.AccountAbilityMapper;
import com.nexa.infrastructure.account.provider.persistence.mapper.AccountGroupMapper;
import com.nexa.infrastructure.account.provider.persistence.mapper.AccountMapper;
import com.nexa.infrastructure.account.provider.persistence.po.AccountPO;
import com.nexa.infrastructure.security.config.SecurityProperties;
import com.nexa.infrastructure.security.crypto.AesGcmFieldEncryptor;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.Base64;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@DisplayName("Provider account credential encryption persistence")
class AccountCredentialsPersistenceTest {

    private static final String CREDENTIALS = "{\"key\":\"sk-provider-secret\"}";

    @Test
    @DisplayName("new writes persist only ciphertext and decrypt on the repository round trip")
    void encryptedRoundTrip() {
        Fixture fixture = fixture();
        doAnswer(invocation -> {
            AccountPO po = invocation.getArgument(0);
            po.setId(42L);
            return 1;
        }).when(fixture.accountMapper).insert(any(AccountPO.class));

        Account saved = fixture.repository.save(account(CREDENTIALS));

        ArgumentCaptor<AccountPO> persisted = ArgumentCaptor.forClass(AccountPO.class);
        verify(fixture.accountMapper).insert(persisted.capture());
        assertEquals("{}", persisted.getValue().getCredentials());
        assertFalse(persisted.getValue().getCredentialsEncrypted().contains("sk-provider-secret"));
        assertEquals(CREDENTIALS, saved.credentials());
        assertEquals(42L, saved.id());
    }

    @Test
    @DisplayName("legacy plaintext JSONB remains readable when ciphertext is absent")
    void legacyPlaintextFallback() {
        Fixture fixture = fixture();
        AccountPO legacy = AccountPO.of(account(null), null);
        legacy.setId(7L);
        legacy.setCredentials(CREDENTIALS);
        when(fixture.accountMapper.selectById(7L)).thenReturn(legacy);
        when(fixture.groupMapper.selectList(any())).thenReturn(List.of());

        Account loaded = fixture.repository.findById(7L).orElseThrow();

        assertEquals(CREDENTIALS, loaded.credentials());
    }

    @Test
    @DisplayName("empty legacy JSONB and absent ciphertext reconstruct as no credentials")
    void noCredentials() {
        Fixture fixture = fixture();
        AccountPO empty = AccountPO.of(account(null), null);
        empty.setId(9L);
        when(fixture.accountMapper.selectById(9L)).thenReturn(empty);
        when(fixture.groupMapper.selectList(any())).thenReturn(List.of());

        Account loaded = fixture.repository.findById(9L).orElseThrow();

        assertNull(loaded.credentials());
        assertNull(empty.getCredentialsEncrypted());
    }

    private static Fixture fixture() {
        AccountMapper accountMapper = mock(AccountMapper.class);
        AccountGroupMapper groupMapper = mock(AccountGroupMapper.class);
        AccountAbilityMapper abilityMapper = mock(AccountAbilityMapper.class);
        FieldEncryptor encryptor = encryptor();
        AccountRepositoryImpl repository = new AccountRepositoryImpl(
                accountMapper, groupMapper, abilityMapper, encryptor);
        return new Fixture(accountMapper, groupMapper, repository);
    }

    private static FieldEncryptor encryptor() {
        SecurityProperties properties = new SecurityProperties();
        byte[] key = new byte[32];
        for (int i = 0; i < key.length; i++) {
            key[i] = (byte) (i + 1);
        }
        properties.getEncryption().setKey(Base64.getEncoder().encodeToString(key));
        return new AesGcmFieldEncryptor(properties);
    }

    private static Account account(String credentials) {
        return Account.create(
                "provider", "openai", "api_key", credentials,
                null, null, null, null, null, null,
                null, null, null, null, null, List.of());
    }

    private record Fixture(
            AccountMapper accountMapper,
            AccountGroupMapper groupMapper,
            AccountRepositoryImpl repository) {
    }
}
