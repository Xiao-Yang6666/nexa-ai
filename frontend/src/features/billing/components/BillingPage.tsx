'use client';

import { AppShell } from '@/features/shell';
import { useBalance, useMonthSpend, useRechargeRecords } from '../model/billing.model';
import styles from './BillingPage.module.css';

/**
 * BillingPage — 账单与计费（S6 console/billing.html 工程化）。
 *
 * 接 GET /api/user/self（F-1045）拿余额；GET /api/log/self/stat（F-4005）拿月消费；
 * GET /api/log/self?type=1（F-4002）拿充值记录。
 * 客户端零泄露：只展示 quota（本人余额/已用）、consumed（本月消费 USD）、充值记录（本人实付）。
 *   不渲染 quota_cost / quota_profit / 上游模型 B / 供应商。
 * loading/empty/error 各态完备。
 */
export function BillingPage() {
  const balance = useBalance();
  const monthSpend = useMonthSpend();
  const recharges = useRechargeRecords(1, 20);

  return (
    <AppShell activeId="billing" title="账单与计费" crumb={['控制台', '账单与计费']}>
      {/* 余额概览 */}
      <section className={styles.topGrid}>
        <div className={`${styles.balCard} nx-fade`}>
          <div className={styles.balLbl}>当前余额</div>
          {balance.isLoading ? (
            <div className={styles.balanceState} role="status">正在加载账户余额…</div>
          ) : balance.isError ? (
            <div className={styles.balanceState} role="alert">
              <span>账户余额加载失败。</span>
              <button type="button" onClick={() => balance.refetch()}>重试</button>
            </div>
          ) : !balance.data ? (
            <div className={styles.balanceState}>暂无账户余额信息。</div>
          ) : (
            <>
              <div className={styles.balVal}>{balance.data.balanceUsd}</div>
              <div className={styles.balSub}>分组：{balance.data.group.toUpperCase()}</div>
              <div className={styles.balMeta}>
                <div>
                  本月已消费
                  <b>{monthSpend.isLoading ? '…' : monthSpend.isError ? '—' : (monthSpend.data ?? '—')}</b>
                </div>
                <div>
                  累计使用
                  <b>{balance.data.usedUsd}</b>
                </div>
                <div>
                  邀请累计奖励
                  <b>{balance.data.affHistoryUsd}</b>
                </div>
              </div>
              {monthSpend.isError ? (
                <div className={styles.inlineError} role="alert">
                  本月消费加载失败。<button type="button" onClick={() => monthSpend.refetch()}>重试</button>
                </div>
              ) : null}
            </>
          )}
        </div>
      </section>

      {/* 充值记录 */}
      <section className={`${styles.tableCard} nx-fade`}>
        <div className={styles.thBar}>
          <h3>充值记录</h3>
        </div>
        <div className={styles.tableWrap}>
          <table>
            <thead>
              <tr>
                <th>时间</th>
                <th className={styles.num}>充值金额</th>
                <th>描述</th>
                <th>状态</th>
              </tr>
            </thead>
            <tbody>
              {recharges.isLoading ? (
                <tr>
                  <td colSpan={4} className={styles.stateCell}>
                    加载中…
                  </td>
                </tr>
              ) : recharges.isError ? (
                <tr>
                  <td colSpan={4} className={styles.stateCell}>
                    充值记录加载失败。<button type="button" onClick={() => recharges.refetch()}>重试</button>
                  </td>
                </tr>
              ) : !recharges.data?.length ? (
                <tr>
                  <td colSpan={4} className={styles.stateCell}>
                    暂无充值记录。
                  </td>
                </tr>
              ) : (
                recharges.data.map((r) => (
                  <tr key={r.id}>
                    <td className="mono-num">{r.time}</td>
                    <td className={`${styles.num} ${styles.amtOk}`}>{r.amountUsd}</td>
                    <td>{r.desc}</td>
                    <td>
                      <span className="badge b-suc">
                        <span className="dot" style={{ background: 'var(--color-success)' }} />
                        成功
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </AppShell>
  );
}
