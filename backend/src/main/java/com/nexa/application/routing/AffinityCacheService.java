package com.nexa.application.routing;

import com.nexa.domain.routing.exception.InvalidAffinityParameterException;
import com.nexa.domain.routing.repository.AffinityCacheRepository;
import com.nexa.domain.routing.vo.AffinityCacheKey;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;
import java.util.Optional;

/**
 * 渠道亲和缓存应用服务（F-2032 清空 / F-2033 用量统计，PRD CH-4 / API-ENDPOINTS 5.4）。
 *
 * <p>合并自原 {@code ClearAffinityCacheUseCase} + {@code QueryAffinityUsageUseCase}：二者同围绕
 * {@link AffinityCacheRepository} 一个端口、同属亲和缓存运维关注点，按内聚度归一为单一服务。
 * 应用层薄编排：入参校验 + 委托 domain 仓储，不含业务规则（backend-engineer §2.1）。</p>
 */
@Service
public class AffinityCacheService {

    private final AffinityCacheRepository cacheRepository;

    /**
     * @param cacheRepository 亲和缓存仓储（domain 端口）
     */
    public AffinityCacheService(AffinityCacheRepository cacheRepository) {
        this.cacheRepository = cacheRepository;
    }

    /**
     * 清空亲和缓存（POST /api/channel_affinity_cache/clear，F-2032）。
     *
     * @param all      true=清全部（与 ruleName 互斥）
     * @param ruleName 规则名（非空时按规则清；与 all 互斥）
     * @return 删除条数
     * @throws InvalidAffinityParameterException all 与 ruleName 都缺失
     */
    @Transactional
    public long clear(Boolean all, String ruleName) {
        boolean hasAll = Boolean.TRUE.equals(all);
        boolean hasRule = ruleName != null && !ruleName.isBlank();
        if (!hasAll && !hasRule) {
            throw new InvalidAffinityParameterException("either all=true or rule_name must be provided");
        }
        if (hasAll) {
            return cacheRepository.clearAll();
        }
        return cacheRepository.clearByRule(ruleName.trim());
    }

    /**
     * 查询用量统计（GET /api/log/channel_affinity_usage_cache，F-2033 + F-4014）。
     *
     * @param ruleName   规则名（必填）
     * @param keyFp      会话键指纹（必填，前端按 SHA-256 前 16 字节 hex 算法计算）
     * @param usingGroup 使用分组（可选）
     * @return 命中返回统计 Map（含 channel_id/hit_count/last_hit_at/expires_at），未命中空
     * @throws InvalidAffinityParameterException rule_name 或 key_fp 缺失
     */
    public Optional<Map<String, Object>> queryUsage(String ruleName, String keyFp, String usingGroup) {
        if (ruleName == null || ruleName.isBlank()) {
            throw new InvalidAffinityParameterException("rule_name is required");
        }
        if (keyFp == null || keyFp.isBlank()) {
            throw new InvalidAffinityParameterException("key_fp is required");
        }
        AffinityCacheKey key = AffinityCacheKey.ofFingerprint(ruleName.trim(), keyFp.trim(),
                usingGroup == null || usingGroup.isBlank() ? null : usingGroup.trim());
        return cacheRepository.queryUsageStats(key);
    }
}
