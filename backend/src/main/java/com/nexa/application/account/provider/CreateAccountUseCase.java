package com.nexa.application.account.provider;

import com.nexa.domain.account.provider.model.Account;
import com.nexa.domain.account.provider.repository.AccountRepository;
import com.nexa.application.account.provider.port.AccountGroupCatalogPort;
import com.nexa.domain.account.provider.exception.InvalidAccountParameterException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.nexa.application.account.provider.command.CreateAccountCommand;

import java.util.HashSet;

/**
 * 创建供应商账号用例（应用层，POST /api/admin/accounts）。
 *
 * <p>薄编排（事务边界）：调聚合工厂 {@link Account#create} 构造合法账号（字段校验/归一在聚合内充血）
 * → 仓储保存 → 返回带 id 的聚合。</p>
 */
@Service
public class CreateAccountUseCase {

    private final AccountRepository accountRepository;
    private final AccountGroupCatalogPort groupCatalog;

    /** @param accountRepository 账号仓储 */
    public CreateAccountUseCase(AccountRepository accountRepository, AccountGroupCatalogPort groupCatalog) {
        this.accountRepository = accountRepository;
        this.groupCatalog = groupCatalog;
    }

    /**
     * 创建账号。
     *
     * @param command 创建命令（name/platform/type 必填）
     * @return 持久化后的账号（含 id）
     * @throws com.nexa.domain.account.provider.exception.InvalidAccountParameterException 字段非法
     */
    @Transactional
    public Account create(CreateAccountCommand command) {
        validateGroups(command.groups());
        Account account = Account.create(
                command.name(), command.platform(), command.type(), command.credentials(),
                command.baseUrl(), command.concurrency(), command.priority(), command.expiresAt(),
                command.autoPauseOnExpired(), command.costMultiplier(),
                command.modelMapping(), command.weight(), command.tag(), command.autoBan(),
                command.models(), command.groups());
        return accountRepository.save(account);
    }

    private void validateGroups(java.util.List<com.nexa.domain.account.provider.vo.AccountGroupRef> groups) {
        if (groups == null) {
            return;
        }
        HashSet<String> seen = new HashSet<>();
        for (var ref : groups) {
            if (!seen.add(ref.group())) {
                throw new InvalidAccountParameterException("duplicate account group: " + ref.group());
            }
            if (!groupCatalog.exists(ref.group())) {
                throw new InvalidAccountParameterException("unknown account group: " + ref.group());
            }
        }
    }
}
