package com.nexa.application.modelgroup.result;

import com.nexa.domain.modelgroup.model.ModelGroup;

/** 管理端价格组列表投影：领域聚合 + 供应账号覆盖统计。 */
public record ModelGroupSummary(
        ModelGroup group,
        long accountCount,
        long activeAccountCount) {
}
