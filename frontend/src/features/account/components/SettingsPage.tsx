'use client';

import Link from 'next/link';
import { AppShell } from '@/features/shell';
import { roleLabel, useSelf } from '../model/account.model';
import styles from './SettingsPage.module.css';

export function SettingsPage() {
  const { data: account, isLoading, isError, refetch } = useSelf();

  if (isLoading) {
    return (
      <AppShell activeId="settings" title="账户信息" crumb={['控制台', '账户信息']}>
        <div className={styles.page}>
          <div className={styles.skeleton} aria-label="正在加载账户信息" />
        </div>
      </AppShell>
    );
  }

  if (isError || !account) {
    return (
      <AppShell activeId="settings" title="账户信息" crumb={['控制台', '账户信息']}>
        <div className={styles.page}>
          <div className={styles.stateBox}>
            <strong>账户信息加载失败</strong>
            <button className="btn btn-sec" type="button" onClick={() => refetch()}>
              重试
            </button>
          </div>
        </div>
      </AppShell>
    );
  }

  const initial = (account.displayName || account.username || 'N').charAt(0).toUpperCase();

  return (
    <AppShell activeId="settings" title="账户信息" crumb={['控制台', '账户信息']}>
      <div className={styles.page}>
        <section className={`${styles.card} nx-fade`}>
          <div className={styles.profile}>
            <div className={styles.avatar} aria-hidden="true">
              {initial}
            </div>
            <div className={styles.identity}>
              <h2>{account.displayName || account.username}</h2>
              <span>@{account.username}</span>
            </div>
            <div className={styles.actions}>
              <Link className="btn btn-primary" href="/keys">
                API 密钥
              </Link>
              <Link className="btn btn-sec" href="/billing">
                账单与计费
              </Link>
            </div>
          </div>

          <dl className={styles.details}>
            <div className={styles.detailRow}>
              <dt>用户 ID</dt>
              <dd className={styles.mono}>{account.id}</dd>
            </div>
            <div className={styles.detailRow}>
              <dt>用户名</dt>
              <dd>{account.username}</dd>
            </div>
            <div className={styles.detailRow}>
              <dt>邮箱</dt>
              <dd>{account.email || '未绑定'}</dd>
            </div>
            <div className={styles.detailRow}>
              <dt>账户角色</dt>
              <dd>{roleLabel(account.role)}</dd>
            </div>
            <div className={styles.detailRow}>
              <dt>账户分组</dt>
              <dd>{account.group}</dd>
            </div>
          </dl>
        </section>
      </div>
    </AppShell>
  );
}
