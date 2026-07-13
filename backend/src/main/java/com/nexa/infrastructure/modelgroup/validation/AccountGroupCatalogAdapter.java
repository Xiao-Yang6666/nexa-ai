package com.nexa.infrastructure.modelgroup.validation;

import com.nexa.application.account.provider.port.AccountGroupCatalogPort;
import com.nexa.domain.modelgroup.repository.ModelGroupRepository;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** modelgroup 上下文向账号管理暴露的只读价格组目录适配器。 */
@Component
public class AccountGroupCatalogAdapter implements AccountGroupCatalogPort {

    private final ModelGroupRepository repository;

    public AccountGroupCatalogAdapter(ModelGroupRepository repository) {
        this.repository = repository;
    }

    @Override
    @Transactional(readOnly = true)
    public boolean exists(String groupCode) {
        if (groupCode == null || groupCode.isBlank()) {
            return false;
        }
        return repository.findByCode(groupCode.trim().toLowerCase()).isPresent();
    }
}
