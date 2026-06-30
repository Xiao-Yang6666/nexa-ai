package com.nexa.application.publicsite;

import com.nexa.application.publicsite.port.PublicSiteSettings;
import com.nexa.domain.publicsite.vo.SiteStatus;
import org.springframework.stereotype.Service;

/**
 * 公开站点查询应用服务（F-4039 营销首页公开状态聚合）。
 *
 * <p>承自原 {@code QuerySiteStatusUseCase}（同聚合的 {@code QueryLegalDocumentUseCase} 为无引用死代码，
 * 法律文本实际走 {@code ops.option.GetPublicContentUseCase}，已随本次收编清理）。编排极薄：从
 * {@link PublicSiteSettings} 端口取公开站点状态聚合并返回（backend-engineer §2.1，application 薄、
 * 不含领域规则）。「零敏感字段」不变量由领域值对象 {@link SiteStatus} 与实现端口共同保证。</p>
 *
 * <p>对齐 openapi {@code GET /api/status}（security: []，公开），出参 {@code StatusAggregateVO}。</p>
 */
@Service
public class PublicSiteQueryService {

    private final PublicSiteSettings settings;

    /**
     * @param settings 公开站点设置端口（infra 提供，只暴露公开安全字段）
     */
    public PublicSiteQueryService(PublicSiteSettings settings) {
        this.settings = settings;
    }

    /**
     * 读取公开站点状态聚合（F-4039）。
     *
     * @return 站点状态聚合值对象（不含任何敏感字段）
     */
    public SiteStatus siteStatus() {
        return settings.siteStatus();
    }
}
