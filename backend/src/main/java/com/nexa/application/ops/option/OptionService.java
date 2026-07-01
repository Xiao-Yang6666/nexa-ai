package com.nexa.application.ops.option;

import com.nexa.domain.ops.exception.InvalidOptionValueException;
import com.nexa.domain.ops.option.Option;
import com.nexa.domain.ops.option.OptionRegistry;
import com.nexa.domain.ops.option.OptionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

/**
 * 全站选项应用服务（F-4017 列表 / F-4018 更新 / F-4027~F-4029 公开内容读 / F-4031 迁移）。
 *
 * <p>合并自原 {@code ListOptionsUseCase} + {@code UpdateOptionUseCase} + {@code GetPublicContentUseCase}
 * + {@code MigrateConsoleSettingUseCase}：四者同围绕 {@link OptionRepository} 一个端口、同属全站选项配置
 * 关注点，按内聚度归一为单一服务。校验规则全在领域（{@link OptionRegistry}/{@link Option}），本类只编排
 * 并守事务边界（backend-engineer §2.1）。</p>
 */
@Service
public class OptionService {

    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(OptionService.class);

    private static final String OLD_API_INFO = "ApiInfo";
    private static final String OLD_FAQ = "FAQ";
    private static final String OLD_ANNOUNCEMENTS = "Announcements";
    private static final String OLD_UPTIME_URL = "UptimeKumaUrl";
    private static final String OLD_UPTIME_SLUG = "UptimeKumaSlug";

    private static final String NEW_API_INFO = "console_setting.api_info";
    private static final String NEW_FAQ = "console_setting.faq";
    private static final String NEW_UPTIME_GROUPS = "uptime_kuma_groups";

    private final OptionRepository optionRepository;

    // PLACEHOLDER_BODY
    /**
     * @param optionRepository 选项仓储
     */
    public OptionService(OptionRepository optionRepository) {
        this.optionRepository = optionRepository;
    }

    /**
     * 查询全站选项（已剔除敏感键，F-4017）。
     *
     * <p>敏感判定收敛在领域值对象 {@link Option#isSensitive()}（以 Token/Secret/Key/secret/api_key
     * 结尾），敏感键的值绝不进列表响应，即便请求方是 root。</p>
     *
     * @return 非敏感选项列表
     */
    public List<Option> list() {
        return optionRepository.findAll().stream()
                .filter(option -> !option.isSensitive())
                .toList();
    }

    /**
     * 更新单个选项（领域校验 + 覆盖写，F-4018）。
     *
     * @param key   配置键
     * @param value 配置值
     * @throws InvalidOptionValueException 校验不通过（→400，含主题/限流分组/合规键禁改）
     */
    @Transactional
    public void update(String key, String value) {
        // ① 领域规则校验（主题白名单 / 限流分组结构 / 合规键禁改）。
        OptionRegistry.validate(key, value);
        // ② 覆盖式写入（幂等）。
        optionRepository.save(Option.of(key, value));
        // ③ 审计：仅记 key，绝不记 value（value 可能含敏感配置，F-4011）。
        log.info("audit option.update key={}", key);
    }

    /**
     * 读取公开内容键的值（缺失或空 → 空串，F-4027~F-4029）。
     *
     * <p>安全：仅允许读取「公开白名单键」，白名单在接口层按端点固定键名调用，本方法提供按键读值的
     * 通用能力 + 缺失归空串语义，防止经此越权读取敏感配置。</p>
     *
     * @param key 公开内容键（由接口层按端点固定传入，非客户端任意指定）
     * @return 值（未设置为空串，对齐契约）
     */
    public String publicContent(String key) {
        return optionRepository.findByKey(key)
                .map(option -> option.value() == null ? "" : option.value())
                .orElse("");
    }

    /**
     * 执行控制台旧设置迁移（幂等，F-4031）。
     *
     * <p>把早期分散的旧选项键迁移为新结构化键并删除旧键；事务内完成读-写-删，整体回滚保证一致。</p>
     */
    @Transactional
    public void migrateConsoleSetting() {
        // ApiInfo → console_setting.api_info。
        migrateKey(OLD_API_INFO, NEW_API_INFO);
        // FAQ → console_setting.faq。
        migrateKey(OLD_FAQ, NEW_FAQ);

        // UptimeKumaUrl + Slug 同时存在才迁为 uptime_kuma_groups（缺其一不迁，避免半截配置）。
        Optional<Option> url = optionRepository.findByKey(OLD_UPTIME_URL);
        Optional<Option> slug = optionRepository.findByKey(OLD_UPTIME_SLUG);
        if (url.isPresent() && slug.isPresent()
                && hasValue(url.get()) && hasValue(slug.get())) {
            // 组装为 groups 结构（url|slug，待 uptime_kuma_groups 模型定型后细化为 JSON 数组）。
            String groups = url.get().value() + "|" + slug.get().value();
            optionRepository.save(Option.of(NEW_UPTIME_GROUPS, groups));
        }

        // 删除全部旧键（幂等：不存在则静默）。
        optionRepository.deleteByKey(OLD_API_INFO);
        optionRepository.deleteByKey(OLD_FAQ);
        optionRepository.deleteByKey(OLD_ANNOUNCEMENTS);
        optionRepository.deleteByKey(OLD_UPTIME_URL);
        optionRepository.deleteByKey(OLD_UPTIME_SLUG);
    }

    /** 旧键存在且有值时搬到新键（值原样搬迁）。 */
    private void migrateKey(String oldKey, String newKey) {
        optionRepository.findByKey(oldKey)
                .filter(this::hasValue)
                .ifPresent(opt -> optionRepository.save(Option.of(newKey, opt.value())));
    }

    private boolean hasValue(Option option) {
        return option.value() != null && !option.value().isBlank();
    }

}
