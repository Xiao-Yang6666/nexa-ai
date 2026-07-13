package com.nexa.application.model;

import com.nexa.application.model.command.ShelvePublicModelCommand;
import com.nexa.application.model.port.RefreshPricingPort;
import com.nexa.domain.model.exception.InvalidModelParameterException;
import com.nexa.domain.model.model.PublicModel;
import com.nexa.domain.model.repository.ModelMetaRepository;
import com.nexa.domain.model.repository.PublicModelRepository;
import com.nexa.domain.modelgroup.exception.ModelGroupNotFoundException;
import com.nexa.domain.modelgroup.model.ModelGroup;
import com.nexa.domain.modelgroup.repository.ModelGroupRepository;
import com.nexa.domain.modelgroup.vo.ModelNames;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * 模型广场发布编排：在同一事务内 upsert 广场商品并覆盖同步其供货组归属。
 */
@Service
public class ShelvePublicModelUseCase {

    private final ModelMetaRepository modelMetaRepository;
    private final PublicModelRepository publicModelRepository;
    private final ModelGroupRepository modelGroupRepository;
    private final RefreshPricingPort refreshPricing;

    public ShelvePublicModelUseCase(ModelMetaRepository modelMetaRepository,
                                    PublicModelRepository publicModelRepository,
                                    ModelGroupRepository modelGroupRepository,
                                    RefreshPricingPort refreshPricing) {
        this.modelMetaRepository = modelMetaRepository;
        this.publicModelRepository = publicModelRepository;
        this.modelGroupRepository = modelGroupRepository;
        this.refreshPricing = refreshPricing;
    }

    /**
     * 幂等发布或更新一个模型。任一商品/供货组写入失败时由事务整体回滚。
     *
     * @param command 发布目标状态
     * @return 发布后的广场商品
     */
    @Transactional
    public PublicModel shelve(ShelvePublicModelCommand command) {
        if (command == null || command.modelName() == null || command.modelName().isBlank()) {
            throw new InvalidModelParameterException("模型名称不能为空");
        }
        String modelName = command.modelName().trim();
        modelMetaRepository.findByModelName(modelName)
                .orElseThrow(() -> new InvalidModelParameterException("模型元数据不存在: " + modelName));

        Set<Long> targetGroupIds = normalizeGroupIds(command.groupIds());
        List<ModelGroup> groups = modelGroupRepository.findAll();
        Set<Long> existingGroupIds = new HashSet<>();
        for (ModelGroup group : groups) {
            existingGroupIds.add(group.id());
        }
        for (Long groupId : targetGroupIds) {
            if (!existingGroupIds.contains(groupId)) {
                throw new ModelGroupNotFoundException(groupId);
            }
        }

        PublicModel existing = publicModelRepository.findByPublicName(modelName).orElse(null);
        boolean willBeEnabled = command.enabled() != null
                ? command.enabled()
                : existing == null || Boolean.TRUE.equals(existing.enabled());
        if (willBeEnabled && targetGroupIds.isEmpty()) {
            throw new InvalidModelParameterException("上架模型至少需要一个价格与供货组");
        }

        PublicModel model;
        if (existing == null) {
            model = PublicModel.create(modelName, command.basePriceRatio(), false, null,
                    command.enabled(), command.displayName(), 0, command.description());
        } else {
            existing.update(command.basePriceRatio(), null, null, command.enabled(),
                    command.displayName(), null, command.description());
            model = existing;
        }
        PublicModel saved = publicModelRepository.save(model);

        long now = Instant.now().getEpochSecond();
        for (ModelGroup group : groups) {
            boolean hasModel = group.models().contains(modelName);
            boolean shouldContain = targetGroupIds.contains(group.id());
            if (hasModel == shouldContain) {
                continue;
            }
            List<String> nextModels = new ArrayList<>(group.models().values());
            if (shouldContain) {
                nextModels.add(modelName);
            } else {
                nextModels.remove(modelName);
            }
            group.update(null, null, ModelNames.of(nextModels), null, null, now);
            modelGroupRepository.save(group);
        }

        refreshPricing.refresh();
        return saved;
    }

    private Set<Long> normalizeGroupIds(List<Long> raw) {
        Set<Long> ids = new HashSet<>();
        for (Long id : raw) {
            if (id == null || id <= 0) {
                throw new InvalidModelParameterException("价格与供货组 ID 非法");
            }
            ids.add(id);
        }
        return ids;
    }
}
