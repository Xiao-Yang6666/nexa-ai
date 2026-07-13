package com.nexa.infrastructure.account.provider.persistence;

import com.baomidou.mybatisplus.core.conditions.Wrapper;
import com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper;
import com.nexa.domain.security.crypto.EncryptedValue;
import com.nexa.domain.security.crypto.FieldEncryptor;
import com.nexa.infrastructure.account.provider.persistence.mapper.AccountMapper;
import com.nexa.infrastructure.account.provider.persistence.po.AccountPO;
import com.nexa.infrastructure.security.config.SecurityProperties;
import com.nexa.infrastructure.security.crypto.AesGcmFieldEncryptor;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.boot.ApplicationArguments;

import java.util.Base64;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@DisplayName("Legacy provider credential migration")
class AccountCredentialsMigrationRunnerTest {

    @Test
    @DisplayName("encrypts legacy JSON and atomically schedules clearing the plaintext column")
    void encryptsLegacyCredentialsAndClearsPlaintext() throws Exception {
        String plainText = "{\"key\":\"legacy-secret\"}";
        AccountMapper mapper = mock(AccountMapper.class);
        FieldEncryptor encryptor = encryptor();
        AccountPO legacy = new AccountPO();
        legacy.setId(17L);
        legacy.setCredentials(plainText);
        when(mapper.selectList(any())).thenReturn(List.of(legacy));
        when(mapper.update(isNull(), any())).thenReturn(1);
        AccountCredentialsMigrationRunner runner = new AccountCredentialsMigrationRunner(mapper, encryptor);

        runner.run(mock(ApplicationArguments.class));

        @SuppressWarnings("unchecked")
        ArgumentCaptor<Wrapper<AccountPO>> updateCaptor = ArgumentCaptor.forClass(Wrapper.class);
        verify(mapper).update(isNull(), updateCaptor.capture());
        UpdateWrapper<AccountPO> update = (UpdateWrapper<AccountPO>) updateCaptor.getValue();
        assertNotNull(update.getSqlSet());
        assertFalse(update.getSqlSet().contains(plainText));
        assertEquals(plainText, decryptOnlyStringParameter(encryptor, update));
    }

    private static String decryptOnlyStringParameter(
            FieldEncryptor encryptor, UpdateWrapper<AccountPO> update) {
        return update.getParamNameValuePairs().values().stream()
                .filter(String.class::isInstance)
                .map(String.class::cast)
                .map(EncryptedValue::ofCipherText)
                .map(encryptor::decrypt)
                .findFirst()
                .orElseThrow();
    }

    private static FieldEncryptor encryptor() {
        SecurityProperties properties = new SecurityProperties();
        byte[] key = new byte[32];
        for (int i = 0; i < key.length; i++) {
            key[i] = (byte) (31 - i);
        }
        properties.getEncryption().setKey(Base64.getEncoder().encodeToString(key));
        return new AesGcmFieldEncryptor(properties);
    }
}
