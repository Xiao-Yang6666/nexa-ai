package com.nexa.domain.account.provider.repository;

import com.nexa.domain.account.provider.model.Account;
import com.nexa.domain.account.provider.vo.Pagination;
import com.nexa.domain.account.provider.vo.AccountListFilter;

import java.util.List;
import java.util.Optional;

/**
 * 供应商账号领域仓储接口（DDD 依赖倒置：domain 定义，infrastructure 实现）。
 *
 * <p>列表用 {@link Pagination} 值对象表达分页（在 Impl 转 Spring PageRequest）。
 * platform 为可空过滤维度。findSchedulable 供未来调度子系统按可调度态筛选账号。</p>
 */
public interface AccountRepository {

    /**
     * 保存账号（新建 id=null 或更新），并维护 account_groups fan-out。
     *
     * @param account 账号聚合
     * @return 持久化后的账号（含回填 id）
     */
    Account save(Account account);

    /**
     * 按 id 查询账号。
     *
     * @param id 账号 id
     * @return 账号（含分组关联），缺失返回空
     */
    Optional<Account> findById(long id);

    /**
     * 分页 + 平台过滤列出账号。
     *
     * @param platform   平台过滤（可空=不过滤）
     * @param pagination 分页参数
     * @return 当前页账号列表
     */
    List<Account> findPage(String platform, Pagination pagination);

    /**
     * 平台过滤计数（列表 total）。
     *
     * @param platform 平台过滤（可空）
     * @return 总数
     */
    long count(String platform);

    /**
     * 按完整管理端条件分页查询。实现必须在分页前应用全部条件。
     */
    default List<Account> findPage(AccountListFilter filter, Pagination pagination) {
        List<Account> filtered = findAll().stream()
                .filter(account -> matches(account, filter))
                .toList();
        int from = Math.min(filtered.size(), Math.max(0, (pagination.page() - 1) * pagination.pageSize()));
        int to = Math.min(filtered.size(), from + pagination.pageSize());
        return filtered.subList(from, to);
    }

    /** 按完整管理端条件计数。 */
    default long count(AccountListFilter filter) {
        return findAll().stream().filter(account -> matches(account, filter)).count();
    }

    private static boolean matches(Account account, AccountListFilter filter) {
        if (filter == null) {
            return true;
        }
        if (filter.platform() != null && !filter.platform().equalsIgnoreCase(account.platform())) {
            return false;
        }
        if (filter.status() != null && !filter.status().equals(account.status().code())) {
            return false;
        }
        if (filter.group() != null
                && account.groups().stream().noneMatch(ref -> filter.group().equals(ref.group()))) {
            return false;
        }
        if (filter.search() == null) {
            return true;
        }
        String query = filter.search().toLowerCase();
        return account.name().toLowerCase().contains(query)
                || (account.id() != null && account.id().toString().equals(query));
    }

    /**
     * 按平台列出账号。
     *
     * @param platform 平台
     * @return 该平台下账号列表
     */
    List<Account> findByPlatform(String platform);

    /**
     * 列出全部账号（不过滤状态），供跨上下文只读集成（模型目录/缺失检测投影账号支持的模型名）。
     *
     * @return 全部账号列表
     */
    List<Account> findAll();

    /**
     * 列出在给定时刻可调度的账号（供调度子系统）。
     *
     * @param now 判定时刻 epoch 秒
     * @return 可调度账号列表
     */
    List<Account> findSchedulable(long now);

    /**
     * 列出某分组下、给定时刻可调度的账号（供转发选 account 取凭证）。
     *
     * <p>先按 account_groups.group 命中该分组的账号，再用领域聚合 {@link Account#isSchedulable(long)}
     * 终判（status=ACTIVE + 未过期 + 未在过载窗）。返回结果按组内优先级升序（小=高优先），
     * 再按账号优先级和 id 稳定排序。</p>
     *
     * @param group 字符串分组（对齐 channel/abilities 的 group）
     * @param now   判定时刻 epoch 秒
     * @return 该分组下可调度的账号列表
     * @deprecated 新调度链路必须同时约束价格组与模型，请使用 {@link #findSchedulableByGroupAndModel}。
     */
    @Deprecated
    List<Account> findSchedulableByGroup(String group, long now);

    /**
     * 列出指定价格组内、可服务给定模型 A 且在给定时刻可调度的账号。
     *
     * <p>{@code account_groups} 是调度边界：不属于该组的账号即使支持同一模型也不得入选。候选账号必须
     * 同时通过 {@link Account#supportsModel(String)} 精确模型校验和 {@link Account#isSchedulable(long)}
     * 状态终判。结果按 account_groups 的组内 priority 升序（小=高优先），再按账号 priority 和 id
     * 稳定排序。</p>
     *
     * @param groupCode 价格组 code
     * @param model     客户请求并解析出的平台模型名 A
     * @param now       判定时刻 epoch 秒
     * @return 该组内支持模型且可调度的账号列表
     */
    List<Account> findSchedulableByGroupAndModel(String groupCode, String model, long now);

    /**
     * 列出可服务给定模型 A、且在给定时刻可调度的账号（兼容旧调用，跨全部分组）。
     *
     * <p>用 {@code abilities} 反向索引按模型粗筛 ACTIVE 行 → 去重 accountId → 装配聚合 →
     * 领域 {@link Account#supportsModel(String)} 精确包含校验（剔除 LIKE 子串误命中）→
     * {@link Account#isSchedulable(long)} 终判（ACTIVE+未过期+未过载）→ priority 升序（小=高优先）。
     * 此方法不提供价格组隔离，不得用于 Relay 主调度链路。</p>
     *
     * @param model 客户请求并解析出的平台模型名 A
     * @param now   判定时刻 epoch 秒
     * @return 可服务该模型且可调度的账号列表（priority 升序）
     */
    List<Account> findSchedulableByModel(String model, long now);

    /**
     * 按 id 删除账号（连带清理 account_groups 关联）。
     *
     * @param id 账号 id
     */
    void deleteById(long id);
}
