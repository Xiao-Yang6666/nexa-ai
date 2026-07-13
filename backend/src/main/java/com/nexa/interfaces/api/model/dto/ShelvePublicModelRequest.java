package com.nexa.interfaces.api.model.dto;

import com.nexa.application.model.command.ShelvePublicModelCommand;

import java.math.BigDecimal;
import java.util.List;

/** 模型广场事务发布请求。模型公开键固定使用 {@code modelName}。 */
public record ShelvePublicModelRequest(
        String modelName,
        BigDecimal basePriceRatio,
        Boolean enabled,
        String displayName,
        String description,
        List<Long> groupIds) {

    public ShelvePublicModelCommand toCommand() {
        return new ShelvePublicModelCommand(
                modelName, basePriceRatio, enabled, displayName, description, groupIds);
    }
}
