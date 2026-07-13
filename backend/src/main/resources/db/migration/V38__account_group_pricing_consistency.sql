-- =============================================================================
-- V38: 供应账号、价格组与倍率口径收敛
--
-- 统一语义：
--   model_groups.base_price_ratio = 价格组售价倍率
--   users.discount_ratio          = 用户售价折扣
--   accounts.cost_multiplier      = 供应账号成本倍率
--
-- 价格组同时是账号池、模型范围、访问权限和售价倍率的业务边界。迁移只做可回滚的
-- backfill/rename/constraint，不删除账号、价格组或历史计费数据。
-- 发布前置条件：先停止所有旧版本后端实例。本迁移会重命名账号倍率列，不支持新旧版本滚动共存。
-- =============================================================================

-- 1. 先删除没有真实账号的历史派生关系，避免它们参与编码校验或恢复软删价格组。
DELETE FROM account_groups ag
WHERE NOT EXISTS (SELECT 1 FROM accounts a WHERE a.id = ag.account_id);

DELETE FROM abilities ability
WHERE NOT EXISTS (SELECT 1 FROM accounts a WHERE a.id = ability.account_id);

-- 组编码进入领域前统一为小写。无法无损归一或会发生碰撞时显式中止，避免静默串组。
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM account_groups
        WHERE lower(trim("group")) !~ '^[a-z0-9_-]+$'
    ) OR EXISTS (
        SELECT 1
        FROM model_groups
        WHERE lower(trim(code)) !~ '^[a-z0-9_-]+$'
    ) THEN
        RAISE EXCEPTION
            'V38 cannot normalize group codes: only [a-z0-9_-] is allowed after trim/lower';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM model_groups
        GROUP BY lower(trim(code))
        HAVING count(*) > 1
    ) OR EXISTS (
        SELECT 1
        FROM account_groups
        GROUP BY account_id, lower(trim("group"))
        HAVING count(*) > 1
    ) THEN
        RAISE EXCEPTION
            'V38 cannot normalize group codes: case/whitespace variants would collide';
    END IF;

    IF EXISTS (
        SELECT 1 FROM model_groups
        WHERE models IS NOT NULL AND jsonb_typeof(models) IS DISTINCT FROM 'array'
    ) THEN
        RAISE EXCEPTION 'V38 cannot migrate model_groups.models: non-array JSON found';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM model_groups mg
        CROSS JOIN LATERAL jsonb_array_elements(COALESCE(mg.models, '[]'::jsonb)) item
        WHERE jsonb_typeof(item) <> 'string' OR trim(item #>> '{}') = ''
    ) THEN
        RAISE EXCEPTION
            'V38 cannot migrate model_groups.models: every item must be a non-blank string';
    END IF;
END
$$;

UPDATE model_groups SET code = lower(trim(code));
UPDATE account_groups SET "group" = lower(trim("group"));
UPDATE abilities SET "group" = lower(trim("group"));

-- 用户与令牌组使用同一业务编码；空令牌组保留为空，交由现有鉴权规则 fail-closed。
UPDATE users SET "group" = lower(trim("group")) WHERE "group" IS NOT NULL;
UPDATE tokens SET "group" = lower(trim("group")) WHERE "group" IS NOT NULL AND trim("group") <> '';

-- 为历史 account_groups 中未登记的字符串组补建价格组，保留已有调度关系。
-- 模型集合取该组所有账号声明模型的并集，避免迁移后访问闸门误拒绝历史流量。
WITH legacy_group_models AS (
    SELECT ag."group" AS code,
           COALESCE(
               jsonb_agg(DISTINCT trim(model_name))
                   FILTER (WHERE trim(model_name) <> ''),
               '[]'::jsonb
           ) AS models
    FROM account_groups ag
    JOIN accounts a ON a.id = ag.account_id
    LEFT JOIN LATERAL regexp_split_to_table(COALESCE(a.models, ''), ',') AS model_name ON TRUE
    GROUP BY ag."group"
)
INSERT INTO model_groups (
    name, code, base_price_ratio, models, access_policy, status,
    description, created_time, updated_time
)
SELECT code, code, 1.0, models, 'PUBLIC', 1,
       '由 V38 从历史账号供货组自动补建',
       EXTRACT(EPOCH FROM NOW())::BIGINT,
       EXTRACT(EPOCH FROM NOW())::BIGINT
FROM legacy_group_models legacy
WHERE NOT EXISTS (
    SELECT 1 FROM model_groups existing WHERE existing.code = legacy.code
)
ON CONFLICT (code) DO NOTHING;

-- 历史上允许软删仍被账号引用的组。新规则禁止这种状态：恢复为可管理但禁用的组，由管理员显式启用。
UPDATE model_groups mg
SET deleted_at = NULL,
    status = 2,
    updated_time = EXTRACT(EPOCH FROM NOW())::BIGINT,
    description = left(COALESCE(mg.description, '') || '（V38 恢复：仍有供应账号绑定）', 255)
WHERE mg.deleted_at IS NOT NULL
  AND EXISTS (
      SELECT 1 FROM account_groups ag WHERE ag."group" = mg.code
  );

-- 已存在的价格组也必须合并账号声明的模型；仅补建缺失组会让空/不完整组被新 fail-closed 闸门拒绝。
WITH account_models AS (
    SELECT ag."group" AS code,
           trim(model_name) AS model_name
    FROM account_groups ag
    JOIN accounts a ON a.id = ag.account_id
    CROSS JOIN LATERAL regexp_split_to_table(COALESCE(a.models, ''), ',') AS model_name
    WHERE trim(model_name) <> ''
), merged_models AS (
    SELECT mg.id,
           COALESCE(
               jsonb_agg(DISTINCT source.model_name ORDER BY source.model_name)
                   FILTER (WHERE source.model_name IS NOT NULL),
               '[]'::jsonb
           ) AS models
    FROM model_groups mg
    LEFT JOIN LATERAL (
        SELECT trim(existing_model) AS model_name
        FROM jsonb_array_elements_text(COALESCE(mg.models, '[]'::jsonb)) AS existing_model
        WHERE trim(existing_model) <> ''
        UNION
        SELECT am.model_name
        FROM account_models am
        WHERE am.code = mg.code
    ) source ON TRUE
    WHERE EXISTS (SELECT 1 FROM account_groups ag WHERE ag."group" = mg.code)
    GROUP BY mg.id
)
UPDATE model_groups mg
SET models = merged.models,
    updated_time = EXTRACT(EPOCH FROM NOW())::BIGINT
FROM merged_models merged
WHERE mg.id = merged.id;

-- 2. 清理其余悬空的派生关系，再补真实关系约束。
DELETE FROM abilities ability
WHERE NOT EXISTS (
    SELECT 1
    FROM account_groups ag
    WHERE ag.account_id = ability.account_id
      AND ag."group" = ability."group"
);

DELETE FROM model_group_access access
WHERE NOT EXISTS (
    SELECT 1 FROM model_groups mg WHERE mg.id = access.model_group_id
);

DELETE FROM abilities older
USING abilities newer
WHERE older.account_id = newer.account_id
  AND older."group" = newer."group"
  AND older.id < newer.id;

ALTER TABLE account_groups
    ADD CONSTRAINT fk_account_groups_account
        FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
    ADD CONSTRAINT fk_account_groups_model_group
        FOREIGN KEY ("group") REFERENCES model_groups(code) ON DELETE RESTRICT;

ALTER TABLE abilities
    ADD CONSTRAINT fk_abilities_account
        FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
    ADD CONSTRAINT fk_abilities_model_group
        FOREIGN KEY ("group") REFERENCES model_groups(code) ON DELETE RESTRICT,
    ADD CONSTRAINT uk_abilities_account_group UNIQUE (account_id, "group");

ALTER TABLE model_group_access
    ADD CONSTRAINT fk_model_group_access_group
        FOREIGN KEY (model_group_id) REFERENCES model_groups(id) ON DELETE CASCADE;

-- 3. 把账号倍率列改成真实业务名。它只进入成本侧，绝不参与客户售价。
ALTER TABLE accounts RENAME COLUMN rate_multiplier TO cost_multiplier;
COMMENT ON COLUMN accounts.cost_multiplier IS
    '供应账号成本倍率（>=0，默认1.0）；成本=A基准倍率×账号成本倍率×tokens，不参与售价';

-- 4. 先归一历史脏值，再让数据库守住领域不变量。未知枚举一律按 fail-closed 处理。
UPDATE accounts SET concurrency = 3 WHERE concurrency < 1;
UPDATE accounts SET priority = 50 WHERE priority < 0;
UPDATE accounts SET cost_multiplier = 1.0 WHERE cost_multiplier IS NULL OR cost_multiplier < 0;
UPDATE accounts SET status = lower(trim(status));
UPDATE accounts SET status = 'disabled'
WHERE status IS NULL OR status NOT IN ('active', 'disabled', 'rate_limited');
UPDATE account_groups SET priority = 50 WHERE priority < 0;
UPDATE model_groups SET base_price_ratio = 1.0
WHERE base_price_ratio IS NULL OR base_price_ratio < 0;
UPDATE model_groups SET access_policy = upper(trim(access_policy));
UPDATE model_groups SET access_policy = 'PRIVATE', status = 2
WHERE access_policy IS NULL OR access_policy NOT IN ('PUBLIC', 'PRIVATE', 'AUTO_LEVEL');
UPDATE model_groups SET status = 2 WHERE status IS NULL OR status NOT IN (1, 2);
UPDATE model_group_access SET subject_type = upper(trim(subject_type));
DELETE FROM model_group_access
WHERE subject_type IS NULL OR subject_type NOT IN ('USER', 'TOKEN');
UPDATE users SET discount_ratio = 1.0
WHERE discount_ratio IS NULL OR discount_ratio < 0;
UPDATE public_models SET base_price_ratio = 1.0
WHERE base_price_ratio IS NULL OR base_price_ratio < 0;

ALTER TABLE accounts
    ADD CONSTRAINT chk_accounts_concurrency CHECK (concurrency >= 1),
    ADD CONSTRAINT chk_accounts_priority CHECK (priority >= 0),
    ADD CONSTRAINT chk_accounts_cost_multiplier CHECK (cost_multiplier >= 0),
    ADD CONSTRAINT chk_accounts_status CHECK (status IN ('active', 'disabled', 'rate_limited'));

ALTER TABLE account_groups
    ADD CONSTRAINT chk_account_groups_priority CHECK (priority >= 0),
    ADD CONSTRAINT chk_account_groups_code CHECK ("group" ~ '^[a-z0-9_-]+$');

ALTER TABLE model_groups
    ADD CONSTRAINT chk_model_groups_code CHECK (code ~ '^[a-z0-9_-]+$'),
    ADD CONSTRAINT chk_model_groups_sell_multiplier CHECK (base_price_ratio >= 0),
    ADD CONSTRAINT chk_model_groups_models_array CHECK (
        models IS NULL OR (
            jsonb_typeof(models) = 'array'
            AND NOT jsonb_path_exists(models, '$[*] ? (@.type() != "string")')
            AND NOT jsonb_path_exists(models, '$[*] ? (@ like_regex "^\\s*$")')
        )
    ),
    ADD CONSTRAINT chk_model_groups_access_policy CHECK (access_policy IN ('PUBLIC', 'PRIVATE', 'AUTO_LEVEL')),
    ADD CONSTRAINT chk_model_groups_status CHECK (status IN (1, 2));

ALTER TABLE model_group_access
    ADD CONSTRAINT chk_model_group_access_subject_type CHECK (subject_type IN ('USER', 'TOKEN'));

ALTER TABLE users
    ADD CONSTRAINT chk_users_discount_ratio CHECK (discount_ratio >= 0);

ALTER TABLE public_models
    ALTER COLUMN base_price_ratio SET NOT NULL,
    ADD CONSTRAINT chk_public_models_base_price_ratio CHECK (base_price_ratio >= 0);

-- 5. 管理端和调度热路径按 group 查账号；组合索引同时覆盖组内优先级排序。
CREATE INDEX IF NOT EXISTS idx_account_groups_group_priority
    ON account_groups ("group", priority, account_id);
