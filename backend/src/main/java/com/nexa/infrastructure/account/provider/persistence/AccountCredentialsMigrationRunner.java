package com.nexa.infrastructure.account.provider.persistence;

import com.baomidou.mybatisplus.core.conditions.update.UpdateWrapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.nexa.domain.security.crypto.FieldEncryptor;
import com.nexa.infrastructure.account.provider.persistence.mapper.AccountMapper;
import com.nexa.infrastructure.account.provider.persistence.po.AccountPO;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Encrypts legacy plaintext provider credentials after Flyway has added the ciphertext column.
 * All old-version backend instances must be stopped before this maintenance-window migration runs.
 */
@Component
@Order(0)
public class AccountCredentialsMigrationRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AccountCredentialsMigrationRunner.class);

    private final AccountMapper accountMapper;
    private final FieldEncryptor fieldEncryptor;

    public AccountCredentialsMigrationRunner(AccountMapper accountMapper, FieldEncryptor fieldEncryptor) {
        this.accountMapper = accountMapper;
        this.fieldEncryptor = fieldEncryptor;
    }

    /**
     * Runs in one transaction so a key/configuration failure cannot leave a partially migrated table.
     * The conditional update also makes concurrent application starts idempotent.
     */
    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        List<AccountPO> legacyAccounts = accountMapper.selectList(
                Wrappers.<AccountPO>query()
                        .apply("credentials <> '{}'::jsonb AND credentials <> 'null'::jsonb")
                        .orderByAsc("id")
                        .last("FOR UPDATE"));

        int migrated = 0;
        for (AccountPO account : legacyAccounts) {
            String plainText = account.getCredentials();
            if (plainText == null || plainText.isBlank()) {
                continue;
            }
            UpdateWrapper<AccountPO> update = Wrappers.<AccountPO>update()
                    .setSql("credentials = '{}'::jsonb")
                    .eq("id", account.getId());
            if (account.getCredentialsEncrypted() == null || account.getCredentialsEncrypted().isBlank()) {
                update.set("credentials_encrypted", fieldEncryptor.encrypt(plainText).cipherText())
                        .isNull("credentials_encrypted");
            }
            migrated += accountMapper.update(null, update);
        }

        if (migrated > 0) {
            log.info("Migrated {} provider account credential record(s) to encrypted storage", migrated);
        }
    }
}
