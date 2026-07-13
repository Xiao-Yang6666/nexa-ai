package com.nexa.infrastructure.account.provider.persistence;

import com.nexa.infrastructure.account.provider.persistence.mapper.AccountMapper;

import com.nexa.infrastructure.account.provider.persistence.mapper.AccountGroupMapper;

import com.nexa.infrastructure.account.provider.persistence.mapper.AccountAbilityMapper;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.toolkit.Wrappers;
import com.nexa.domain.account.provider.model.Account;
import com.nexa.domain.account.provider.repository.AccountRepository;
import com.nexa.domain.account.provider.vo.AccountGroupRef;
import com.nexa.domain.account.provider.vo.Pagination;
import com.nexa.domain.account.provider.vo.AccountListFilter;
import com.nexa.domain.security.crypto.EncryptedValue;
import com.nexa.domain.security.crypto.FieldEncryptor;
import com.nexa.infrastructure.account.provider.persistence.po.AccountAbilityPO;
import com.nexa.infrastructure.account.provider.persistence.po.AccountGroupPO;
import com.nexa.infrastructure.account.provider.persistence.po.AccountPO;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * 领域仓储 {@link AccountRepository} 的 MyBatis-Plus 实现（基础设施层适配器）。
 *
 * <p>DDD 依赖倒置落地：domain 定义接口，本类用 {@link AccountMapper} + {@link AccountGroupMapper}
 * + {@link AccountAbilityMapper} + PO 就近工厂映射实现它。领域聚合 {@link Account} 与 PO 分离。
 * {@code account_groups}/{@code abilities} 关联在 save 时 fan-out、delete 时 fan-in（仿 channel→abilities）。</p>
 */
@Repository
public class AccountRepositoryImpl implements AccountRepository {

    private final AccountMapper mapper;
    private final AccountGroupMapper groupMapper;
    private final AccountAbilityMapper abilityMapper;
    private final FieldEncryptor fieldEncryptor;

    /**
     * @param mapper        账号 Mapper
     * @param groupMapper   账号-分组关联 Mapper
     * @param abilityMapper abilities 路由索引 Mapper
     * @param fieldEncryptor 供应凭证加解密端口
     */
    public AccountRepositoryImpl(AccountMapper mapper,
                                 AccountGroupMapper groupMapper,
                                 AccountAbilityMapper abilityMapper,
                                 FieldEncryptor fieldEncryptor) {
        this.mapper = mapper;
        this.groupMapper = groupMapper;
        this.abilityMapper = abilityMapper;
        this.fieldEncryptor = fieldEncryptor;
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public Account save(Account account) {
        AccountPO po = AccountPO.of(account, encryptCredentials(account.credentials()));
        if (po.getId() == null) {
            mapper.insert(po);
        } else {
            mapper.updateById(po);
        }
        account.assignId(po.getId());
        rebuildGroups(po.getId(), account.groups());
        rebuildAbilities(po.getId(), account);
        return toDomain(po, account.groups());
    }

    /** {@inheritDoc} */
    @Override
    public Optional<Account> findById(long id) {
        return Optional.ofNullable(mapper.selectById(id))
                .map(e -> toDomain(e, loadGroups(e.getId())));
    }

    /** {@inheritDoc} */
    @Override
    public List<Account> findPage(String platform, Pagination pagination) {
        // platform 可空=不过滤；ORDER BY priority DESC, id ASC；限量取当前页（与原 JPQL + Pageable 等价）。
        String p = normalizeFilter(platform);
        int page = Math.max(1, pagination.page());
        int pageSize = Math.max(1, pagination.pageSize());
        int offset = (page - 1) * pageSize;
        LambdaQueryWrapper<AccountPO> w = Wrappers.<AccountPO>lambdaQuery()
                .eq(p != null, AccountPO::getPlatform, p)
                .orderByDesc(AccountPO::getPriority)
                .orderByAsc(AccountPO::getId)
                .last("LIMIT " + pageSize + " OFFSET " + offset);   // page/pageSize 已 clamp 为可信整数
        return mapper.selectList(w).stream()
                .map(e -> toDomain(e, loadGroups(e.getId())))
                .toList();
    }

    /** {@inheritDoc} */
    @Override
    public long count(String platform) {
        String p = normalizeFilter(platform);
        return mapper.selectCount(Wrappers.<AccountPO>lambdaQuery()
                .eq(p != null, AccountPO::getPlatform, p));
    }

    /** {@inheritDoc} */
    @Override
    public List<Account> findByPlatform(String platform) {
        return mapper.selectList(Wrappers.<AccountPO>lambdaQuery()
                        .eq(AccountPO::getPlatform, platform)).stream()
                .map(e -> toDomain(e, loadGroups(e.getId())))
                .toList();
    }

    /** {@inheritDoc} */
    @Override
    public List<Account> findAll() {
        return mapper.selectList(null).stream()
                .map(e -> toDomain(e, loadGroups(e.getId())))
                .toList();
    }

    /** {@inheritDoc} */
    @Override
    public List<Account> findSchedulable(long now) {
        // 先按 active 初筛（DB 索引命中），再用领域聚合 isSchedulable 终判过期/过载窗。
        return findActivePos().stream()
                .map(e -> toDomain(e, loadGroups(e.getId())))
                .filter(a -> a.isSchedulable(now))
                .toList();
    }

    /** {@inheritDoc} */
    @Override
    public List<Account> findSchedulableByGroup(String group, long now) {
        String g = normalizeFilter(group);
        if (g == null) {
            return List.of();
        }
        return loadSchedulableGroupCandidates(g, null, now).stream()
                .map(GroupCandidate::account)
                .toList();
    }

    /** {@inheritDoc} */
    @Override
    public List<Account> findPage(AccountListFilter filter, Pagination pagination) {
        int page = Math.max(1, pagination.page());
        int pageSize = Math.max(1, pagination.pageSize());
        int offset = (page - 1) * pageSize;
        LambdaQueryWrapper<AccountPO> query = buildListQuery(filter)
                .orderByDesc(AccountPO::getPriority)
                .orderByAsc(AccountPO::getId)
                .last("LIMIT " + pageSize + " OFFSET " + offset);
        return mapper.selectList(query).stream()
                .map(po -> toDomain(po, loadGroups(po.getId())))
                .toList();
    }

    /** {@inheritDoc} */
    @Override
    public long count(AccountListFilter filter) {
        return mapper.selectCount(buildListQuery(filter));
    }

    /** {@inheritDoc} */
    @Override
    public List<Account> findSchedulableByGroupAndModel(String groupCode, String model, long now) {
        String g = normalizeFilter(groupCode);
        String m = normalizeFilter(model);
        if (g == null || m == null) {
            return List.of();
        }
        return loadSchedulableGroupCandidates(g, m, now).stream()
                .map(GroupCandidate::account)
                .toList();
    }

    /** {@inheritDoc} */
    @Override
    public List<Account> findSchedulableByModel(String model, long now) {
        String m = normalizeFilter(model);
        if (m == null) {
            return List.of();
        }
        // 1) abilities 按模型 LIKE 粗筛 active 行 → accountId 去重；2) 装配聚合；
        // 3) 领域 supportsModel 精确包含（剔除 LIKE 子串误命中）+ isSchedulable 终判；
        // 4) priority 升序（小=高优先）。兼容旧调用；Relay 主链必须使用按组 + 模型查询。
        LambdaQueryWrapper<AccountAbilityPO> w = Wrappers.<AccountAbilityPO>lambdaQuery()
                .eq(AccountAbilityPO::getStatus, "active")
                .like(AccountAbilityPO::getModels, m);   // MP 自动包裹 %m%，等价原 modelLike
        return abilityMapper.selectList(w).stream()
                .map(AccountAbilityPO::getAccountId)
                .distinct()
                .map(mapper::selectById)
                .filter(java.util.Objects::nonNull)
                .map(e -> toDomain(e, loadGroups(e.getId())))
                .filter(a -> a.supportsModel(m))
                .filter(a -> a.isSchedulable(now))
                .sorted(java.util.Comparator.comparingInt(Account::priority))
                .toList();
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public void deleteById(long id) {
        groupMapper.delete(Wrappers.<AccountGroupPO>lambdaQuery().eq(AccountGroupPO::getAccountId, id));
        abilityMapper.delete(Wrappers.<AccountAbilityPO>lambdaQuery().eq(AccountAbilityPO::getAccountId, id));
        mapper.deleteById(id);
    }

    /** ACTIVE 态账号初筛（priority DESC, id ASC）——等价原 {@code findActive()} JPQL。 */
    private List<AccountPO> findActivePos() {
        return mapper.selectList(Wrappers.<AccountPO>lambdaQuery()
                .eq(AccountPO::getStatus, "active")
                .orderByDesc(AccountPO::getPriority)
                .orderByAsc(AccountPO::getId));
    }

    private static String normalizeFilter(String platform) {
        return (platform == null || platform.isBlank()) ? null : platform.trim();
    }

    private List<AccountGroupRef> loadGroups(Long accountId) {
        return groupMapper.selectList(Wrappers.<AccountGroupPO>lambdaQuery()
                        .eq(AccountGroupPO::getAccountId, accountId)).stream()
                .map(g -> new AccountGroupRef(g.getGroup(), g.getPriority()))
                .toList();
    }

    private LambdaQueryWrapper<AccountPO> buildListQuery(AccountListFilter filter) {
        AccountListFilter f = filter == null ? AccountListFilter.byPlatform(null) : filter;
        LambdaQueryWrapper<AccountPO> query = Wrappers.<AccountPO>lambdaQuery();
        query.eq(f.platform() != null, AccountPO::getPlatform, f.platform());
        query.eq(f.status() != null, AccountPO::getStatus, f.status());

        if (f.group() != null) {
            List<Long> accountIds = groupMapper.selectList(Wrappers.<AccountGroupPO>lambdaQuery()
                            .eq(AccountGroupPO::getGroup, f.group()))
                    .stream()
                    .map(AccountGroupPO::getAccountId)
                    .distinct()
                    .toList();
            if (accountIds.isEmpty()) {
                query.apply("1 = 0");
            } else {
                query.in(AccountPO::getId, accountIds);
            }
        }

        if (f.search() != null) {
            Long exactId = parseId(f.search());
            query.and(nested -> {
                nested.like(AccountPO::getName, f.search());
                if (exactId != null) {
                    nested.or().eq(AccountPO::getId, exactId);
                }
            });
        }
        return query;
    }

    private static Long parseId(String value) {
        try {
            return Long.valueOf(value);
        } catch (NumberFormatException ignored) {
            return null;
        }
    }

    private List<GroupCandidate> loadSchedulableGroupCandidates(String group, String model, long now) {
        List<AccountGroupPO> groupRefs = groupMapper.selectList(Wrappers.<AccountGroupPO>lambdaQuery()
                .eq(AccountGroupPO::getGroup, group));
        if (groupRefs.isEmpty()) {
            return List.of();
        }

        List<Long> accountIds = groupRefs.stream()
                .map(AccountGroupPO::getAccountId)
                .distinct()
                .toList();
        LambdaQueryWrapper<AccountPO> accountQuery = Wrappers.<AccountPO>lambdaQuery()
                .in(AccountPO::getId, accountIds)
                .eq(AccountPO::getStatus, "active")
                .like(model != null, AccountPO::getModels, model);
        Map<Long, AccountPO> accountsById = new HashMap<>();
        for (AccountPO po : mapper.selectList(accountQuery)) {
            accountsById.put(po.getId(), po);
        }
        if (accountsById.isEmpty()) {
            return List.of();
        }

        Map<Long, List<AccountGroupRef>> groupsByAccountId = loadGroups(accountsById.keySet().stream().toList());
        return groupRefs.stream()
                .map(groupRef -> loadGroupCandidate(groupRef, accountsById, groupsByAccountId))
                .flatMap(Optional::stream)
                .filter(candidate -> model == null || candidate.account().supportsModel(model))
                .filter(candidate -> candidate.account().isSchedulable(now))
                .sorted(java.util.Comparator
                        .comparingInt(GroupCandidate::groupPriority)
                        .thenComparingInt(candidate -> candidate.account().priority())
                        .thenComparingLong(candidate -> candidate.account().id()))
                .toList();
    }

    private Optional<GroupCandidate> loadGroupCandidate(
            AccountGroupPO groupRef,
            Map<Long, AccountPO> accountsById,
            Map<Long, List<AccountGroupRef>> groupsByAccountId) {
        AccountPO po = accountsById.get(groupRef.getAccountId());
        if (po == null) {
            return Optional.empty();
        }
        return Optional.of(new GroupCandidate(
                groupRef.getPriority(),
                toDomain(po, groupsByAccountId.getOrDefault(po.getId(), List.of()))));
    }

    private Map<Long, List<AccountGroupRef>> loadGroups(List<Long> accountIds) {
        Map<Long, List<AccountGroupRef>> groupsByAccountId = new HashMap<>();
        groupMapper.selectList(Wrappers.<AccountGroupPO>lambdaQuery()
                        .in(AccountGroupPO::getAccountId, accountIds))
                .forEach(group -> groupsByAccountId
                        .computeIfAbsent(group.getAccountId(), ignored -> new java.util.ArrayList<>())
                        .add(new AccountGroupRef(group.getGroup(), group.getPriority())));
        return groupsByAccountId;
    }

    private Account toDomain(AccountPO po, List<AccountGroupRef> groups) {
        return po.toDomain(groups, resolveCredentials(po));
    }

    private String resolveCredentials(AccountPO po) {
        String encrypted = normalizeCredentials(po.getCredentialsEncrypted());
        if (encrypted != null) {
            return fieldEncryptor.decrypt(EncryptedValue.ofCipherText(encrypted));
        }
        return normalizeCredentials(po.getCredentials());
    }

    private String encryptCredentials(String credentials) {
        String plainText = normalizeCredentials(credentials);
        return plainText == null ? null : fieldEncryptor.encrypt(plainText).cipherText();
    }

    private static String normalizeCredentials(String value) {
        if (value == null || value.isBlank() || "{}".equals(value.trim()) || "null".equals(value.trim())) {
            return null;
        }
        return value;
    }

    private record GroupCandidate(int groupPriority, Account account) {
    }

    /**
     * 重建某账号的 account_groups 关联（save 后调用）：先按 accountId 全删，再 fan-out 插入。
     *
     * @param accountId 账号 id
     * @param groups    分组关联集合
     */
    private void rebuildGroups(Long accountId, List<AccountGroupRef> groups) {
        if (accountId == null) {
            return;
        }
        groupMapper.delete(Wrappers.<AccountGroupPO>lambdaQuery().eq(AccountGroupPO::getAccountId, accountId));
        if (groups == null || groups.isEmpty()) {
            return;
        }
        for (AccountGroupRef ref : groups) {
            groupMapper.insert(new AccountGroupPO(accountId, ref.group(), ref.priority()));
        }
    }

    /**
     * 重建某账号的 abilities 路由索引（save 后调用）：先按 accountId 全删，再 fan-out 插入。
     *
     * @param accountId 账号 id
     * @param account   账号聚合
     */
    private void rebuildAbilities(Long accountId, Account account) {
        if (accountId == null) {
            return;
        }
        abilityMapper.delete(Wrappers.<AccountAbilityPO>lambdaQuery().eq(AccountAbilityPO::getAccountId, accountId));
        if (account.groups() == null || account.groups().isEmpty()) {
            return;
        }
        long now = Instant.now().getEpochSecond();
        for (AccountGroupRef ref : account.groups()) {
            abilityMapper.insert(new AccountAbilityPO(
                    accountId,
                    ref.group(),
                    account.models(),
                    account.tag(),
                    account.status().code(),
                    now,
                    now));
        }
    }
}
