'use client';

import { useEffect, useState } from 'react';
import { AppShell } from '@/features/shell';
import { ApiError } from '@/shared/api';
import { Button } from '@/shared/ui';
import {
  formatCacheBytes,
  usdToQuotaStr,
  useClearCache,
  usePerformanceStats,
  useResetStats,
  useSaveOption,
  useSysSettings,
  validateSysSettings,
} from '../model/system.model';
import styles from './SysSettingsPage.module.css';

type Pane = 'account' | 'operations';

function SwitchRow({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className={styles.swRow}>
      <div className={styles.swInfo}>
        <div className={styles.t}>{title}</div>
        <div className={styles.d}>{description}</div>
      </div>
      <label className="switch">
        <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
        <span className="track" />
        <span className="thumb" />
      </label>
    </div>
  );
}

export function SysSettingsPage() {
  const [activePane, setActivePane] = useState<Pane>('account');
  const settings = useSysSettings();
  const saveOption = useSaveOption();
  const clearCache = useClearCache();
  const resetStats = useResetStats();
  const performance = usePerformanceStats();

  const [registerEnabled, setRegisterEnabled] = useState(false);
  const [emailVerification, setEmailVerification] = useState(false);
  const [newUserQuotaUsd, setNewUserQuotaUsd] = useState('0.00');
  const [saveHint, setSaveHint] = useState('');
  const [operationHint, setOperationHint] = useState('');

  useEffect(() => {
    if (!settings.data) return;
    setRegisterEnabled(settings.data.registerEnabled);
    setEmailVerification(settings.data.emailVerification);
    setNewUserQuotaUsd(settings.data.newUserQuotaUsd);
  }, [settings.data]);

  async function handleSave() {
    const error = validateSysSettings({ registerEnabled, emailVerification, newUserQuotaUsd });
    if (error) {
      setSaveHint(error);
      return;
    }

    setSaveHint('保存中…');
    try {
      await saveOption.mutateAsync({ key: 'RegisterEnabled', value: String(registerEnabled) });
      await saveOption.mutateAsync({ key: 'EmailVerificationEnabled', value: String(emailVerification) });
      await saveOption.mutateAsync({ key: 'QuotaForNewUser', value: usdToQuotaStr(newUserQuotaUsd) });
      setSaveHint('设置已生效');
    } catch (requestError) {
      setSaveHint(requestError instanceof ApiError ? requestError.message : '保存失败，请重试');
    }
  }

  async function handleClearCache() {
    if (!window.confirm('确认清空运行缓存？')) return;
    setOperationHint('清空中…');
    try {
      const result = await clearCache.mutateAsync();
      setOperationHint(`已删除 ${result.deleted_count ?? 0} 项，释放 ${formatCacheBytes(result.freed_bytes)}`);
    } catch (requestError) {
      setOperationHint(requestError instanceof ApiError ? requestError.message : '清空失败，请重试');
    }
  }

  async function handleResetStats() {
    if (!window.confirm('确认重置全站统计数据？该操作不可恢复。')) return;
    setOperationHint('重置中…');
    try {
      await resetStats.mutateAsync();
      setOperationHint('统计数据已重置');
    } catch (requestError) {
      setOperationHint(requestError instanceof ApiError ? requestError.message : '重置失败，请重试');
    }
  }

  return (
    <AppShell activeId="sys" title="系统设置" crumb={['管理后台', '系统', '系统设置']}>
      {settings.isError ? (
        <section className={styles.banner} role="alert">
          <span className={styles.txt}>
            加载系统设置失败：{settings.error instanceof ApiError ? settings.error.message : '请稍后重试'}
          </span>
          <Button variant="ghost" size="sm" onClick={() => settings.refetch()}>重试</Button>
        </section>
      ) : null}

      <div className={styles.layout}>
        <nav className={styles.nav} aria-label="系统设置分类">
          <button className={activePane === 'account' ? styles.on : undefined} onClick={() => setActivePane('account')} type="button">
            注册与额度
          </button>
          <button className={activePane === 'operations' ? styles.on : undefined} onClick={() => setActivePane('operations')} type="button">
            运维操作
          </button>
        </nav>

        <div>
          <div className={`${styles.pane} ${activePane === 'account' ? styles.on : ''}`}>
            <section className={styles.card}>
              <h3>注册策略</h3>
              <p className={styles.desc}>这些设置保存后立即影响匿名状态接口与注册流程。</p>
              <SwitchRow
                title="开放注册"
                description="关闭后，新用户注册请求会被服务端拒绝。"
                checked={registerEnabled}
                onChange={setRegisterEnabled}
              />
              <SwitchRow
                title="邮箱验证码"
                description="开启后，注册请求必须同时提供邮箱和有效验证码。"
                checked={emailVerification}
                onChange={setEmailVerification}
              />
            </section>

            <section className={styles.card}>
              <h3>新账号额度</h3>
              <p className={styles.desc}>新注册账号创建时写入的初始可用额度。</p>
              <div className={styles.field}>
                <label className="field-label" htmlFor="new-user-quota">默认额度（美元）</label>
                <input
                  id="new-user-quota"
                  className="input mono-num"
                  inputMode="decimal"
                  value={newUserQuotaUsd}
                  disabled={settings.isLoading}
                  onChange={(event) => setNewUserQuotaUsd(event.target.value)}
                />
              </div>
            </section>

            <div className={styles.saveBar}>
              <span className={styles.hint} role="status">{saveHint}</span>
              <span className={styles.grow} />
              <Button onClick={handleSave} disabled={settings.isLoading || settings.isError || saveOption.isPending}>
                {saveOption.isPending ? '保存中…' : '保存设置'}
              </Button>
            </div>
          </div>

          <div className={`${styles.pane} ${activePane === 'operations' ? styles.on : ''}`}>
            <section className={styles.dangerZone}>
              <h3>运维操作</h3>
              <div className={styles.dangerItem}>
                <div className={styles.diInfo}>
                  <div className={styles.t}>清空运行缓存</div>
                  <div className={styles.d}>当前磁盘缓存 {performance.isError ? '读取失败' : performance.isLoading ? '读取中…' : formatCacheBytes(performance.data)}</div>
                </div>
                <Button variant="danger" size="sm" onClick={handleClearCache} disabled={clearCache.isPending}>清空缓存</Button>
              </div>
              <div className={styles.dangerItem}>
                <div className={styles.diInfo}>
                  <div className={styles.t}>重置统计数据</div>
                  <div className={styles.d}>清零全站请求、费用与 Token 统计。</div>
                </div>
                <Button variant="danger" size="sm" onClick={handleResetStats} disabled={resetStats.isPending}>重置统计</Button>
              </div>
              {operationHint ? <div className="field-hint" role="status">{operationHint}</div> : null}
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
