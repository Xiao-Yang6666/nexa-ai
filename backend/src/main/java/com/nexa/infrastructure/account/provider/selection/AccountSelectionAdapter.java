package com.nexa.infrastructure.account.provider.selection;

import com.nexa.domain.account.provider.model.Account;
import com.nexa.domain.account.provider.repository.AccountRepository;
import com.nexa.domain.relay.port.AccountSelectionPort;
import com.nexa.domain.relay.port.SelectedAccount;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ThreadLocalRandom;
import java.util.function.LongUnaryOperator;

/**
 * 账号选择端口适配器（account.provider BC 实现 relay 域定义的 {@link AccountSelectionPort}）。
 *
 * <p>依赖倒置落地：relay 域只依赖 {@code AccountSelectionPort} 接口，本适配器在 account BC 内用
 * {@link AccountRepository#findSchedulableByGroupAndModel} 选账号、裁剪为 {@link SelectedAccount} 投影回传，
 * 并承接转发失败时的限流/过载状态回写。relay 不编译期耦合 account 聚合内部。</p>
 *
 * <p>选择策略(原汁 sub2api 的 group 汇合)：
 * <ol>
 *   <li>按价格组 + 模型取可调度账号池（仓储精确校验模型与状态，并按组内 priority 升序）；</li>
 *   <li>platform 软对齐：先在平台匹配的子集里选；子集空则放宽到全池(避免无账号可用)；</li>
 *   <li>排除本次已尝试的 accountId(重试)，锁定最高组内/账号优先级层，再按 weight 加权抽签。</li>
 * </ol></p>
 */
@Component
public class AccountSelectionAdapter implements AccountSelectionPort {

    private final AccountRepository accountRepository;
    private final LongUnaryOperator boundedRandom;

    /**
     * @param accountRepository 供应商账号仓储
     */
    @Autowired
    public AccountSelectionAdapter(AccountRepository accountRepository) {
        this(accountRepository, bound -> ThreadLocalRandom.current().nextLong(bound));
    }

    AccountSelectionAdapter(AccountRepository accountRepository, LongUnaryOperator boundedRandom) {
        this.accountRepository = accountRepository;
        this.boundedRandom = boundedRandom;
    }

    /** {@inheritDoc} */
    @Override
    @Transactional(readOnly = true)
    public Optional<SelectedAccount> selectAccount(String groupCode, String requestedModel, String platform,
                                                    Set<Long> excludeAccountIds) {
        if (groupCode == null || groupCode.isBlank()
                || requestedModel == null || requestedModel.isBlank()) {
            return Optional.empty();
        }
        Set<Long> excluded = excludeAccountIds == null ? Set.of() : excludeAccountIds;
        List<Account> pool = accountRepository.findSchedulableByGroupAndModel(
                groupCode.trim(), requestedModel.trim(), now());

        // platform 软对齐：先在平台匹配子集选；空则放宽到全池。
        String wantPlatform = (platform == null || platform.isBlank()) ? null : platform.trim();
        Optional<Account> picked = pickByPriorityAndWeight(pool, excluded, wantPlatform, groupCode.trim());
        if (picked.isEmpty() && wantPlatform != null) {
            picked = pickByPriorityAndWeight(pool, excluded, null, groupCode.trim()); // 放宽平台约束再试。
        }
        return picked.map(this::toSelected);
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public void markRateLimited(long accountId, Long resetAt) {
        accountRepository.findById(accountId).ifPresent(a -> {
            a.markRateLimited(resetAt);
            accountRepository.save(a);
        });
    }

    /** {@inheritDoc} */
    @Override
    @Transactional
    public void markOverloaded(long accountId, Long until) {
        accountRepository.findById(accountId).ifPresent(a -> {
            a.markOverloaded(until);
            accountRepository.save(a);
        });
    }

    /**
     * 从可用池中锁定最高优先级层，并在层内按账号权重抽签。
     *
     * <p>组内 priority 是第一排序键，账号 priority 是同组优先级下的第二排序键，二者均为数值越小越优先。
     * weight 只在这两个键都相同的层内生效；存在正权重时，weight=0 的账号不参与抽签；整层均为 0 时
     * 等概率选择，保证未配置权重的存量账号仍可用。</p>
     *
     * @param pool         已按优先级升序的可调度账号池
     * @param excluded     需排除的 accountId
     * @param wantPlatform 期望平台(null=不约束)
     * @param groupCode    当前价格组
     * @return 抽中的账号
     */
    private Optional<Account> pickByPriorityAndWeight(List<Account> pool, Set<Long> excluded,
                                                      String wantPlatform, String groupCode) {
        List<Account> eligible = pool.stream()
                .filter(a -> a.id() != null && !excluded.contains(a.id()))
                .filter(a -> wantPlatform == null || wantPlatform.equalsIgnoreCase(a.platform()))
                .filter(a -> groupPriority(a, groupCode) != Integer.MAX_VALUE)
                .toList();
        if (eligible.isEmpty()) {
            return Optional.empty();
        }

        int bestGroupPriority = eligible.stream()
                .mapToInt(a -> groupPriority(a, groupCode))
                .min()
                .orElseThrow();
        int bestAccountPriority = eligible.stream()
                .filter(a -> groupPriority(a, groupCode) == bestGroupPriority)
                .mapToInt(Account::priority)
                .min()
                .orElseThrow();
        List<Account> tier = eligible.stream()
                .filter(a -> groupPriority(a, groupCode) == bestGroupPriority)
                .filter(a -> a.priority() == bestAccountPriority)
                .toList();
        return weightedPick(tier);
    }

    private Optional<Account> weightedPick(List<Account> tier) {
        if (tier.isEmpty()) {
            return Optional.empty();
        }
        if (tier.size() == 1) {
            return Optional.of(tier.getFirst());
        }

        long totalWeight = 0L;
        for (Account account : tier) {
            if (account.weight() > 0) {
                totalWeight += account.weight();
            }
        }
        if (totalWeight == 0L) {
            return Optional.of(tier.get((int) randomIndex(tier.size())));
        }

        long hit = randomIndex(totalWeight);
        long cumulative = 0L;
        for (Account account : tier) {
            if (account.weight() > 0) {
                cumulative += account.weight();
                if (hit < cumulative) {
                    return Optional.of(account);
                }
            }
        }
        throw new IllegalStateException("weighted account selection exhausted unexpectedly");
    }

    private long randomIndex(long bound) {
        return Math.floorMod(boundedRandom.applyAsLong(bound), bound);
    }

    private static int groupPriority(Account account, String groupCode) {
        return account.groups().stream()
                .filter(ref -> groupCode.equals(ref.group()))
                .mapToInt(ref -> ref.priority())
                .findFirst()
                .orElse(Integer.MAX_VALUE);
    }

    private SelectedAccount toSelected(Account a) {
        return new SelectedAccount(
                a.id(), a.credentials(), a.baseUrl(), a.platform(), a.costMultiplier(),
                a.modelMapping(), a.models(), a.tag(), a.weight());
    }

    private long now() {
        return Instant.now().getEpochSecond();
    }
}
