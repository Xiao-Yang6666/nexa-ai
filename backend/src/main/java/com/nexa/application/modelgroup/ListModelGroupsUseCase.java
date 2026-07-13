package com.nexa.application.modelgroup;

import com.nexa.domain.modelgroup.model.ModelGroup;
import com.nexa.domain.modelgroup.repository.ModelGroupRepository;
import com.nexa.domain.modelgroup.vo.AccessPolicy;
import com.nexa.application.modelgroup.port.AccountGroupUsagePort;
import com.nexa.application.modelgroup.result.ModelGroupSummary;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * 列出模型组用例（管理端）。
 *
 * <p>只读用例：可选按 access_policy 过滤（缺省返回全部存活组，按 id 升序）。非法策略字面量 → 400。</p>
 */
@Service
public class ListModelGroupsUseCase {

    private final ModelGroupRepository repository;
    private final AccountGroupUsagePort accountGroupUsage;

    /**
     * @param repository 模型组仓储
     */
    public ListModelGroupsUseCase(ModelGroupRepository repository,
                                  AccountGroupUsagePort accountGroupUsage) {
        this.repository = repository;
        this.accountGroupUsage = accountGroupUsage;
    }

    /**
     * 列出模型组。
     *
     * @param accessPolicy 可选访问策略字面量过滤（null/空白 = 全部）
     * @return 模型组列表
     * @throws com.nexa.domain.modelgroup.exception.InvalidModelGroupParameterException 策略非法（→400）
     */
    @Transactional(readOnly = true)
    public List<ModelGroup> list(String accessPolicy) {
        if (accessPolicy == null || accessPolicy.isBlank()) {
            return repository.findAll();
        }
        return repository.findByAccessPolicy(AccessPolicy.fromWire(accessPolicy));
    }

    /** 列出价格组及其供应账号覆盖统计。 */
    @Transactional(readOnly = true)
    public List<ModelGroupSummary> listSummaries(String accessPolicy) {
        return list(accessPolicy).stream().map(group -> {
            AccountGroupUsagePort.Usage usage = accountGroupUsage.usageOf(group.code());
            return new ModelGroupSummary(
                    group, usage.totalAccountCount(), usage.activeAccountCount());
        }).toList();
    }
}
