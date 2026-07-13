# 供应账号、价格与供货组、倍率架构基线

状态：已落地第一阶段（2026-07-13）

## 1. 结论

Nexa 不再新增一套独立“账号组”。现有 `model_groups` 升格为统一的**价格与供货组**，同时承担四个职责：

1. 客户可使用的对外模型集合；
2. 客户售价倍率；
3. 用户/令牌访问权限；
4. 可为该组供货的上游账号池。

`accounts` 只表示一个可调度的上游供应账号。账号通过 `account_groups` 绑定到一个或多个价格与供货组，
关联上的 `priority` 是账号在该组内的调度优先级。

该设计借鉴 sub2api 的 `group -> account pool` 管理主线，但保留 Nexa 已有的“对外模型 A + 账号级 A→B 映射”模型，
不会照搬 sub2api 与订阅账号类型强绑定的全部字段。

## 2. 统一术语

| 产品术语 | 当前代码/表 | 唯一语义 |
|---|---|---|
| 供应账号 | `Account` / `accounts` | 上游凭证、endpoint、状态、容量、模型能力与成本 |
| 价格与供货组 | `ModelGroup` / `model_groups` | 可售模型、售价倍率、访问权限、账号池边界 |
| 账号供货关系 | `AccountGroupRef` / `account_groups` | 账号可为哪个组供货，以及组内优先级 |
| 对外模型 A | `PublicModel` / `public_models` | 客户请求和展示的模型 SKU |
| 上游模型 B | `Account.modelMapping` | 选中账号后实际发送给上游的模型名 |
| 用户折扣 | `User.discountRatio` | 单个用户的额外售价折扣，不影响成本 |

代码中暂时保留 `ModelGroup` 类名和 `/api/admin/model_group` 路径以降低迁移风险；管理界面统一展示为
“价格与供货组”。

## 3. 四种倍率

倍率必须按作用侧命名，不再使用无上下文的 `rate_multiplier`：

| 倍率 | 存储 | 作用侧 | 默认值 |
|---|---|---|---|
| 模型基准售价倍率 | `public_models.base_price_ratio` | 售价、成本共同基准 | `1.0` |
| 价格组售价倍率 | `model_groups.base_price_ratio` | 仅售价 | `1.0` |
| 用户专属折扣 | `users.discount_ratio` | 仅售价 | `1.0` |
| 账号成本倍率 | `accounts.cost_multiplier` | 仅成本 | `1.0` |

`completionRatio` 用于把输出 token 折算成等效 token：

```text
weightedTokens = promptTokens + completionTokens * completionRatio

quotaSell = floor(
  weightedTokens
  * modelBaseSellRatio
  * groupSellRatio
  * userDiscountRatio
  / 500000
)

quotaCost = floor(
  weightedTokens
  * modelBaseSellRatio
  * accountCostMultiplier
  / 500000
)

quotaProfit = quotaSell - quotaCost
```

售价合成倍率非零但折算结果为 `0` 时，按最小计费 `1 quota`；免费倍率为 `0` 时仍为 `0`。
成本不执行最小计费。账号成本倍率不得进入售价，用户折扣和价格组售价倍率不得进入成本。

## 4. 路由主链

```mermaid
flowchart LR
  T["Token.group"] --> G["加载价格与供货组"]
  G --> A["校验启用、模型范围、访问授权"]
  A --> P["按 group + public model A 查询账号池"]
  P --> S["过滤账号状态、过期、限流、过载"]
  S --> O["组内 priority -> 账号 priority -> id"]
  O --> M["账号级 A -> B 映射"]
  M --> U["使用账号凭证和 baseUrl 请求上游"]
  U --> B["按组售价倍率和账号成本倍率结算"]
```

关键约束：

- 账号必须同时属于 `Token.group` 且声明支持模型 A；只支持同一模型但属于其它组的账号不得入选。
- `account_groups.priority` 越小优先级越高；相同时再比较 `accounts.priority` 和账号 id。
- 空 group、不存在、已删除、已禁用或模型集为空的组一律 fail-closed。
- 请求模型不在组内、私有组未授权一律在选账号和扣费前拒绝。
- 价格组不存在或不可用时不得回落 `1.0` 继续计费。
- 日志必须记录真实上游模型 B，不得把恒等解析阶段的 A 写成 B。

## 5. 管理流程

### 5.1 新建价格与供货组

管理员先创建组，配置唯一 code、可售模型、售价倍率、访问策略和状态。code 创建后不可修改，因为令牌和账号
供货关系都以它作为稳定业务标识。

### 5.2 绑定供应账号

供应账号编辑页从已存在的价格与供货组中选择“可供货价格组”，并为每个组设置独立 priority。保存时：

- 非法、重复或不存在的组 code 直接拒绝；
- 前端必须回显并保留每组 priority；
- 账号模型能力、A→B 映射和成本倍率与供货关系一起维护。

### 5.3 删除价格与供货组

仍有供应账号绑定的组不得删除。管理员必须先解除全部供货关系，再执行软删除。该规则由应用层冲突检查和
数据库外键共同保护。

### 5.4 用户倍率

用户管理页可以独立修改 `discount_ratio`。它是用户在价格组售价基础上的额外折扣，不代表会员角色，
也不改变账号成本。

## 6. 数据库约束

`V38__account_group_pricing_consistency.sql` 完成以下收敛：

- 将历史字符串账号组补建为价格与供货组，避免存量关系丢失；
- 将 `accounts.rate_multiplier` 重命名为 `cost_multiplier`；
- 为账号、价格组、账号供货关系和派生能力表增加外键；
- 为倍率、并发、优先级、状态、JSON 数组增加 CHECK；
- 为 `(group, priority, account_id)` 增加调度索引；
- 保持追加式迁移，不再删除存量账号或价格数据。

HTTP 写入使用 `cost_multiplier`。后端暂时接受旧 `rate_multiplier` 作为输入别名，管理视图也保留同值的旧响应字段，
供旧客户端平滑迁移。

`V39__encrypt_account_credentials.sql` 为供应账号新增独立的 `credentials_encrypted` 密文列。应用使用现有
`FieldEncryptor` 以 AES-256-GCM 写入随机 IV 的认证加密信封，新写入同时把 legacy `credentials` JSONB 清空为
`{}`。启动迁移在单事务和行锁内加密存量明文；读取在迁移窗口内优先解密密文，仅在密文为空时兼容旧 JSONB。
数据库 CHECK 保证已有密文的行不能再次写回明文，管理 API 始终不返回凭证。

V38/V39 是维护窗口迁移，不是 expand/contract 迁移。发布时必须先停止全部旧后端实例，再启动新版本执行
Flyway 和凭证明文迁移；旧版本仍依赖 `rate_multiplier` 与明文 `credentials`，不得与新版本滚动共存。

## 7. 与 sub2api 的取舍

本阶段采用：

- group 是账号调度池和销售策略的共同边界；
- 账号可属于多个组，关系上有组内 priority；
- 账号倍率只记成本，组倍率只记售价；
- 管理端展示组的启用账号数/总账号数。

本阶段不直接照搬：

- session window、订阅账号专属配额窗口等 Nexa 暂无消费链路的字段；
- sub2api 当前完整的 input/output/cache/per-request 多维成本价表；
- 平台特定的 OAuth、隐私状态和图片/视频组配置。

这些能力只有在领域链路能够真实消费时才加入，避免继续出现“可配置但运行期不生效”的字段。

## 8. 下一阶段边界

第一阶段仍保留 `accounts.models` 逗号串、`model_mapping` JSON 和派生 `abilities`。后续应按以下顺序演进：

1. 建立结构化 `account_model_capabilities(account_id, public_model, upstream_model, enabled)`；
2. 用结构化能力表替代 `accounts.models`、`model_mapping` 和 `abilities.models LIKE`；
3. 确有多维成本需求时新增 `account_model_pricing`，支持 input/output/cache/per-request；
4. 将用户余额、token 配额、usage log 和成本利润放入同一结算事务；
5. 再接入并发占用、权重、健康度和亲和路由，删除未生效的管理字段。

在这些表和消费链路完成前，不应再新增另一套 channel、账号组或倍率 KV。
