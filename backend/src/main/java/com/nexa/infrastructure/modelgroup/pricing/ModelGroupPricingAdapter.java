package com.nexa.infrastructure.modelgroup.pricing;

import com.nexa.domain.modelgroup.model.ModelGroup;
import com.nexa.domain.modelgroup.repository.ModelGroupRepository;
import com.nexa.domain.relay.port.ModelGroupPricingPort;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.Optional;

/**
 * 模型组定价端口适配器（modelgroup BC 实现 relay 域定义的 {@link ModelGroupPricingPort}，REQ-05 计费）。
 *
 * <p>依赖倒置落地：relay 域只依赖 {@code ModelGroupPricingPort} 接口，本适配器在 modelgroup BC 内用
 * {@link ModelGroupRepository} 按分组 code 查模型组并返回其售价倍率（{@code ModelGroup.basePriceRatio}）。
 * 这样 relay 不编译期耦合 modelgroup 内部，模型组的查询/软删过滤等细节封装在本 BC。</p>
 *
 * <p>可用性判定：仅<b>启用且模型集非空</b>的模型组返回倍率。空模型集、禁用或不存在的组返回 empty，
 * 由调用方 fail-closed，禁止回落 1.0 造成越权或错价。
 * code 空白 / 无匹配 / 已软删（仓储 {@code @SQLRestriction} 自动过滤）→ {@link Optional#empty()}。</p>
 */
@Component
public class ModelGroupPricingAdapter implements ModelGroupPricingPort {

    private final ModelGroupRepository modelGroupRepository;

    /**
     * @param modelGroupRepository 模型组仓储
     */
    public ModelGroupPricingAdapter(ModelGroupRepository modelGroupRepository) {
        this.modelGroupRepository = modelGroupRepository;
    }

    /** {@inheritDoc} */
    @Override
    public Optional<BigDecimal> priceRatioOf(String groupCode) {
        if (groupCode == null || groupCode.isBlank()) {
            return Optional.empty();
        }
        return modelGroupRepository.findByCode(groupCode.trim().toLowerCase())
                .filter(ModelGroup::isSelectable)
                .map(ModelGroup::basePriceRatio)
                .map(r -> r.value());
    }
}
