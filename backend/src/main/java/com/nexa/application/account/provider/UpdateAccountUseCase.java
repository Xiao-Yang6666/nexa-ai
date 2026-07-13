package com.nexa.application.account.provider;

import com.nexa.domain.account.provider.exception.AccountNotFoundException;
import com.nexa.domain.account.provider.model.Account;
import com.nexa.domain.account.provider.repository.AccountRepository;
import com.nexa.application.account.provider.port.AccountGroupCatalogPort;
import com.nexa.domain.account.provider.exception.InvalidAccountParameterException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.nexa.application.account.provider.command.UpdateAccountCommand;

import java.util.HashSet;

/**
 * 编辑供应商账号用例（应用层，PUT /api/admin/accounts，覆盖式）。
 *
 * <p>薄编排：按 id 加载聚合（缺失抛 404）→ 调聚合 {@link Account#update}（校验/归一/凭证保留在充血内）
 * → 仓储保存。credentials 空白表示保留原值。</p>
 */
@Service
public class UpdateAccountUseCase {

    private final AccountRepository accountRepository;
    private final AccountGroupCatalogPort groupCatalog;

    /** @param accountRepository 账号仓储 */
    public UpdateAccountUseCase(AccountRepository accountRepository, AccountGroupCatalogPort groupCatalog) {
        this.accountRepository = accountRepository;
        this.groupCatalog = groupCatalog;
    }

    /**
     * 编辑账号。
     *
     * @param command 编辑命令（id/name/platform/type 必填）
     * @return 更新后的账号
     * @throws AccountNotFoundException 账号不存在
     * @throws com.nexa.domain.account.provider.exception.InvalidAccountParameterException 字段非法
     */
    @Transactional
    public Account update(UpdateAccountCommand command) {
        validateGroups(command.groups());
        Account account = accountRepository.findById(command.id())
                .orElseThrow(() -> new AccountNotFoundException(command.id()));
        account.update(command.name(), command.platform(), command.type(), command.credentials(),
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
