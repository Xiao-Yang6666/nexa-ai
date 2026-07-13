package com.nexa.application.model.command;

import java.math.BigDecimal;
import java.util.List;

/**
 * 将真实模型发布到模型广场的事务命令。
 *
 * <p>{@code modelName} 同时作为模型元数据键、广场公开键和供货组模型键，避免可编辑别名造成
 * 商品目录与 Relay 路由断链。{@code groupIds} 是该模型发布后的完整目标供货组集合。</p>
 */
public record ShelvePublicModelCommand(
        String modelName,
        BigDecimal basePriceRatio,
        Boolean enabled,
        String displayName,
        String description,
        List<Long> groupIds) {

    public ShelvePublicModelCommand {
        groupIds = groupIds == null ? List.of() : List.copyOf(groupIds);
    }
}
