package com.nexa.infrastructure.account.provider.integration;

import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.nexa.application.modelgroup.port.AccountGroupUsagePort;
import com.nexa.infrastructure.account.provider.persistence.mapper.AccountGroupMapper;
import com.nexa.infrastructure.account.provider.persistence.mapper.AccountMapper;
import com.nexa.infrastructure.account.provider.persistence.po.AccountGroupPO;
import com.nexa.infrastructure.account.provider.persistence.po.AccountPO;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/** account 上下文向价格组管理暴露的账号使用统计适配器。 */
@Component
public class AccountGroupUsageAdapter implements AccountGroupUsagePort {

    private final AccountGroupMapper groupMapper;
    private final AccountMapper accountMapper;

    public AccountGroupUsageAdapter(AccountGroupMapper groupMapper, AccountMapper accountMapper) {
        this.groupMapper = groupMapper;
        this.accountMapper = accountMapper;
    }

    @Override
    @Transactional(readOnly = true)
    public Usage usageOf(String groupCode) {
        if (groupCode == null || groupCode.isBlank()) {
            return Usage.EMPTY;
        }
        List<Long> accountIds = groupMapper.selectList(Wrappers.<AccountGroupPO>lambdaQuery()
                        .eq(AccountGroupPO::getGroup, groupCode.trim().toLowerCase()))
                .stream()
                .map(AccountGroupPO::getAccountId)
                .distinct()
                .toList();
        if (accountIds.isEmpty()) {
            return Usage.EMPTY;
        }
        long active = accountMapper.selectCount(Wrappers.<AccountPO>lambdaQuery()
                .in(AccountPO::getId, accountIds)
                .eq(AccountPO::getStatus, "active"));
        return new Usage(accountIds.size(), active);
    }
}
