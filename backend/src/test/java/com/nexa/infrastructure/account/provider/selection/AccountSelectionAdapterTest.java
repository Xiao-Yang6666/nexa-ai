package com.nexa.infrastructure.account.provider.selection;

import com.nexa.domain.account.provider.model.Account;
import com.nexa.domain.account.provider.repository.AccountRepository;
import com.nexa.domain.account.provider.vo.AccountStatus;
import com.nexa.domain.account.provider.vo.Pagination;
import com.nexa.domain.relay.port.SelectedAccount;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * {@link AccountSelectionAdapter} 单测：按价格组 + 模型 A 选 account、组内优先级、跨组隔离、
 * platform 软对齐、排除重试、限流/过载回写。
 *
 * <p>用内存桩仓储走真实充血聚合(Account.create/markRateLimited 等)，不引入 Mockito 行为脚本。</p>
 */
@DisplayName("AccountSelectionAdapter 账号选择适配器")
class AccountSelectionAdapterTest {

    @Test
    @DisplayName("按组内 priority 升序选账号，不受账号全局 priority 反向干扰")
    void selectsByGroupPriorityAscending() {
        StubRepo repo = new StubRepo();
        repo.add(acc("group-low", "openai", 10, "m1", "default", 80));
        repo.add(acc("group-high", "openai", 90, "m1", "default", 10));
        AccountSelectionAdapter adapter = new AccountSelectionAdapter(repo);

        SelectedAccount sel = adapter.selectAccount("default", "m1", null, Set.of()).orElseThrow();
        assertEquals("{\"key\":\"group-high-cred\"}", sel.credentials(), "应选组内 priority=10 的账号");
        assertEquals("openai", sel.platform());
    }

    @Test
    @DisplayName("weight 只在同一组内和账号 priority 层内按比例抽签")
    void selectsByWeightWithinSamePriorityTier() {
        StubRepo repo = new StubRepo();
        repo.add(acc("weight-one", "openai", 20, "m1", "default", 10, 1));
        repo.add(acc("weight-three", "openai", 20, "m1", "default", 10, 3));
        AccountSelectionAdapter adapter = new AccountSelectionAdapter(repo, bound -> {
            assertEquals(4L, bound);
            return 1L;
        });

        SelectedAccount sel = adapter.selectAccount("default", "m1", null, Set.of()).orElseThrow();
        assertEquals("{\"key\":\"weight-three-cred\"}", sel.credentials());
    }

    @Test
    @DisplayName("同优先级整层 weight 为零时等概率回退，不固定取首个")
    void fallsBackToUniformPickWhenTierWeightsAreZero() {
        StubRepo repo = new StubRepo();
        repo.add(acc("first", "openai", 20, "m1", "default", 10, 0));
        repo.add(acc("second", "openai", 20, "m1", "default", 10, 0));
        AccountSelectionAdapter adapter = new AccountSelectionAdapter(repo, bound -> {
            assertEquals(2L, bound);
            return 1L;
        });

        SelectedAccount sel = adapter.selectAccount("default", "m1", null, Set.of()).orElseThrow();
        assertEquals("{\"key\":\"second-cred\"}", sel.credentials());
    }

    @Test
    @DisplayName("低优先级账号不能凭更大 weight 越级")
    void weightDoesNotCrossPriorityTier() {
        StubRepo repo = new StubRepo();
        repo.add(acc("preferred", "openai", 10, "m1", "default", 10, 0));
        repo.add(acc("weighted-lower", "openai", 20, "m1", "default", 10, 100));
        AccountSelectionAdapter adapter = new AccountSelectionAdapter(repo, ignored -> {
            throw new AssertionError("单账号优先级层不应抽签");
        });

        SelectedAccount sel = adapter.selectAccount("default", "m1", null, Set.of()).orElseThrow();
        assertEquals("{\"key\":\"preferred-cred\"}", sel.credentials());
    }

    @Test
    @DisplayName("价格组是调度边界：同模型的其他组账号不会串池")
    void isolatesAccountsAcrossGroups() {
        StubRepo repo = new StubRepo();
        repo.add(acc("other-group", "openai", 1, "m1", "premium", 1));
        repo.add(acc("current-group", "openai", 99, "m1", "default", 90));
        AccountSelectionAdapter adapter = new AccountSelectionAdapter(repo);

        SelectedAccount sel = adapter.selectAccount("default", "m1", null, Set.of()).orElseThrow();
        assertEquals("{\"key\":\"current-group-cred\"}", sel.credentials());
    }

    @Test
    @DisplayName("platform 软对齐：优先选平台匹配的账号")
    void prefersPlatformMatch() {
        StubRepo repo = new StubRepo();
        repo.add(acc("openai-acc", "openai", 10, "m1")); // 更高优先但平台不匹配
        repo.add(acc("anthropic-acc", "anthropic", 50, "m1"));
        AccountSelectionAdapter adapter = new AccountSelectionAdapter(repo);

        SelectedAccount sel = adapter.selectAccount("default", "m1", "anthropic", Set.of()).orElseThrow();
        assertEquals("{\"key\":\"anthropic-acc-cred\"}", sel.credentials(), "平台匹配优先于纯优先级");
    }

    @Test
    @DisplayName("platform 无匹配 → 放宽约束回落到全池最高优先")
    void fallsBackWhenNoPlatformMatch() {
        StubRepo repo = new StubRepo();
        repo.add(acc("openai-acc", "openai", 10, "m1"));
        AccountSelectionAdapter adapter = new AccountSelectionAdapter(repo);

        SelectedAccount sel = adapter.selectAccount("default", "m1", "gemini", Set.of()).orElseThrow();
        assertEquals("{\"key\":\"openai-acc-cred\"}", sel.credentials(), "无 gemini 账号 → 放宽选 openai");
    }

    @Test
    @DisplayName("排除已尝试账号(重试)→ 取次优先")
    void excludesTriedAccounts() {
        StubRepo repo = new StubRepo();
        Account high = acc("high", "openai", 10, "m1");
        Account low = acc("low", "openai", 80, "m1");
        repo.add(high);
        repo.add(low);
        AccountSelectionAdapter adapter = new AccountSelectionAdapter(repo);

        SelectedAccount sel = adapter.selectAccount("default", "m1", null, Set.of(high.id())).orElseThrow();
        assertEquals("{\"key\":\"low-cred\"}", sel.credentials(), "排除 high 后取 low");
    }

    @Test
    @DisplayName("账号不支持该模型 → 不入选")
    void excludesAccountsNotSupportingModel() {
        StubRepo repo = new StubRepo();
        repo.add(acc("only-m2", "openai", 10, "m2"));
        AccountSelectionAdapter adapter = new AccountSelectionAdapter(repo);
        assertTrue(adapter.selectAccount("default", "m1", null, Set.of()).isEmpty(), "无账号支持 m1 → empty");
    }

    @Test
    @DisplayName("空模型 / 无可用账号 → empty")
    void emptyWhenNoAccount() {
        StubRepo repo = new StubRepo();
        AccountSelectionAdapter adapter = new AccountSelectionAdapter(repo);
        assertTrue(adapter.selectAccount("default", "m1", null, Set.of()).isEmpty(), "无账号 → empty");
        assertTrue(adapter.selectAccount("default", "  ", null, Set.of()).isEmpty(), "空模型 → empty");
        assertTrue(adapter.selectAccount("  ", "m1", null, Set.of()).isEmpty(), "空分组 → empty");
    }

    @Test
    @DisplayName("markRateLimited / markOverloaded 回写账号状态并持久化")
    void writesBackRateLimitAndOverload() {
        StubRepo repo = new StubRepo();
        Account a = acc("a", "openai", 10, "m1");
        repo.add(a);
        AccountSelectionAdapter adapter = new AccountSelectionAdapter(repo);

        adapter.markRateLimited(a.id(), 9999L);
        assertEquals(AccountStatus.RATE_LIMITED, repo.findById(a.id()).orElseThrow().status());

        Account b = acc("b", "openai", 10, "m1");
        repo.add(b);
        long until = Instant.now().getEpochSecond() + 60;
        adapter.markOverloaded(b.id(), until);
        Account reloaded = repo.findById(b.id()).orElseThrow();
        assertEquals(until, reloaded.overloadUntil());
        assertFalse(reloaded.isSchedulable(Instant.now().getEpochSecond()), "过载窗内不可调度");
    }

    // ---- helpers ----

    private static Account acc(String name, String platform, int priority, String model) {
        return acc(name, platform, priority, model, "default", 50);
    }

    private static Account acc(String name, String platform, int priority, String model,
                               String group, int groupPriority) {
        return acc(name, platform, priority, model, group, groupPriority, 0);
    }

    private static Account acc(String name, String platform, int priority, String model,
                               String group, int groupPriority, int weight) {
        return Account.create(name, platform, "api_key", "{\"key\":\"" + name + "-cred\"}",
                null, null, priority, null, null, null,
                null, weight, null, null, model,
                List.of(com.nexa.domain.account.provider.vo.AccountGroupRef.of(group, groupPriority)));
    }

    /** 内存桩仓储：仅实现 adapter 用到的方法，走真实充血聚合。 */
    static class StubRepo implements AccountRepository {
        private final Map<Long, Account> store = new LinkedHashMap<>();
        private long seq = 0;

        void add(Account a) {
            save(a);
        }

        @Override
        public Account save(Account a) {
            if (a.id() == null) {
                a.assignId(++seq);
            }
            store.put(a.id(), a);
            return a;
        }

        @Override
        public Optional<Account> findById(long id) {
            return Optional.ofNullable(store.get(id));
        }

        @Override
        @Deprecated
        public List<Account> findSchedulableByGroup(String group, long now) {
            if (group == null || group.isBlank()) {
                return List.of();
            }
            List<Account> out = new ArrayList<>();
            for (Account a : store.values()) {
                boolean inGroup = a.groups().stream().anyMatch(g -> group.equals(g.group()));
                if (inGroup && a.isSchedulable(now)) {
                    out.add(a);
                }
            }
            out.sort(Comparator.comparingInt(a -> groupPriority(a, group)));
            return out;
        }

        @Override
        public List<Account> findSchedulableByGroupAndModel(String groupCode, String model, long now) {
            if (groupCode == null || groupCode.isBlank() || model == null || model.isBlank()) {
                return List.of();
            }
            return store.values().stream()
                    .filter(a -> a.groups().stream().anyMatch(g -> groupCode.equals(g.group())))
                    .filter(a -> a.supportsModel(model))
                    .filter(a -> a.isSchedulable(now))
                    .sorted(Comparator.comparingInt((Account a) -> groupPriority(a, groupCode))
                            .thenComparingInt(Account::priority)
                            .thenComparingLong(Account::id))
                    .toList();
        }

        @Override
        public List<Account> findSchedulableByModel(String model, long now) {
            if (model == null || model.isBlank()) {
                return List.of();
            }
            List<Account> out = new ArrayList<>();
            for (Account a : store.values()) {
                if (a.supportsModel(model) && a.isSchedulable(now)) {
                    out.add(a);
                }
            }
            out.sort(Comparator.comparingInt(Account::priority));
            return out;
        }

        @Override
        public List<Account> findPage(String platform, Pagination pagination) {
            return List.copyOf(store.values());
        }

        @Override
        public long count(String platform) {
            return store.size();
        }

        @Override
        public List<Account> findByPlatform(String platform) {
            return List.copyOf(store.values());
        }

        @Override
        public List<Account> findAll() {
            return List.copyOf(store.values());
        }

        @Override
        public List<Account> findSchedulable(long now) {
            return store.values().stream().filter(a -> a.isSchedulable(now)).toList();
        }

        @Override
        public void deleteById(long id) {
            store.remove(id);
        }

        private static int groupPriority(Account account, String group) {
            return account.groups().stream()
                    .filter(ref -> group.equals(ref.group()))
                    .mapToInt(com.nexa.domain.account.provider.vo.AccountGroupRef::priority)
                    .findFirst()
                    .orElse(Integer.MAX_VALUE);
        }
    }
}
