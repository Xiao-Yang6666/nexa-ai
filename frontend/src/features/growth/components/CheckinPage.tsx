'use client';

import { AppShell } from '@/features/shell';
import { usePublicCapabilities } from '@/features/shell/model/public-capabilities.model';
import { useCheckinStatus, useCheckinMutation } from '../model/growth.model';
import styles from './CheckinPage.module.css';

const DOW = ['日', '一', '二', '三', '四', '五', '六'];

function Tick() {
  return (
    <svg className={styles.calTick} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 13l4 4 10-11" />
    </svg>
  );
}

export function CheckinPage() {
  const capabilities = usePublicCapabilities();
  const enabled = capabilities.data?.checkinEnabled === true;
  const status = useCheckinStatus(enabled);
  const checkin = useCheckinMutation();
  const data = status.data;
  const actionLabel = data?.checkedToday ? '今日已签到' : checkin.isPending ? '签到中…' : '快速签到';
  const actions = enabled ? (
    <button className="btn btn-primary" disabled={!data || data.checkedToday || checkin.isPending} onClick={() => checkin.mutate()}>
      {actionLabel}
    </button>
  ) : null;

  return (
    <AppShell activeId="checkin" title="每日签到" crumb={['控制台', '每日签到']} actions={actions}>
      {capabilities.isLoading ? (
        <section className={styles.hero} aria-label="正在加载签到信息"><div className={styles.skeleton} /><div className={styles.skeleton} /></section>
      ) : capabilities.isError ? (
        <section className={`${styles.tableCard} ${styles.stateBox}`} role="alert">
          <div className={styles.t}>签到状态加载失败</div>
          <div>暂时无法确认签到功能是否开放。</div>
          <button className="btn btn-sec" type="button" style={{ marginTop: 'var(--space-4)' }} onClick={() => capabilities.refetch()}>重试</button>
        </section>
      ) : !enabled ? (
        <section className={`${styles.tableCard} ${styles.stateBox}`}>
          <div className={styles.t}>每日签到暂未开放</div>
          <div>该功能当前未启用。</div>
        </section>
      ) : status.isLoading ? (
        <section className={styles.hero} aria-label="正在加载签到信息"><div className={styles.skeleton} /><div className={styles.skeleton} /></section>
      ) : status.isError || !data ? (
        <section className={`${styles.tableCard} ${styles.stateBox}`} role="alert">
          <div className={styles.t}>签到信息加载失败</div>
          <div>服务暂时没有返回签到状态。</div>
          <button className="btn btn-sec" type="button" style={{ marginTop: 'var(--space-4)' }} onClick={() => status.refetch()}>重试</button>
        </section>
      ) : (
        <>
          <section className={styles.hero}>
            <article className={`${styles.card} nx-fade`}>
              <div className={styles.streakMeta}>
                <span className="muted">本月连续签到</span>
                <h3>{data.streak} 天</h3>
                <p>累计签到 <span className={styles.hl}>{data.totalCheckins} 天</span>，累计获得额度 <span className={styles.hl}>{data.totalRewardUsd}</span>。</p>
              </div>
            </article>
            <article className={`${styles.card} ${styles.today} nx-fade`}>
              <div className={styles.todayLabel}>今日状态</div>
              <div className={styles.todayReward}>{data.checkedToday ? '奖励已到账' : '签到后按当前规则发放额度'}</div>
              <button className={`btn btn-primary ${styles.btnBig}`} disabled={data.checkedToday || checkin.isPending} onClick={() => checkin.mutate()}>{actionLabel}</button>
              {checkin.isError ? <div className="field-err">{(checkin.error as Error)?.message ?? '签到失败'}</div> : null}
            </article>
          </section>

          <section className={styles.calWrap}>
            <article className={`${styles.card} ${styles.calCard} ${styles.calPanel} nx-fade`}>
              <div className={styles.calHead}>
                <span className={styles.calMonth}>{data.calMonthLabel}</span>
                <span className="muted">已签到 <b>{data.monthChecked}</b> 天</span>
              </div>
              <div className={styles.calGrid}>
                {DOW.map((day) => <div key={day} className={styles.calDow}>{day}</div>)}
                {data.calendar.map((cell, index) => cell.state === 'empty'
                  ? <div key={`empty-${index}`} className={`${styles.calCell} ${styles.empty}`} />
                  : <div key={cell.day} className={`${styles.calCell} ${styles[cell.state]}`}>{cell.day}{cell.state === 'done' || cell.state === 'today' ? <Tick /> : null}</div>)}
              </div>
              <div className={styles.calLegend}>
                <span><i className={styles.legDone} />已签到</span>
                <span><i className={styles.legToday} />今天</span>
                <span><i className={styles.legFuture} />未签到 / 未来</span>
              </div>
            </article>
            <article className={`${styles.card} ${styles.calStatus} nx-fade`}>
              <h3 className={styles.sectionTitle}>本月签到概览</h3>
              <div className={styles.calStat}><span>本月已签到</span><b>{data.monthChecked} 天</b></div>
              <div className={styles.calStat}><span>累计获得额度</span><b>{data.totalRewardUsd}</b></div>
              <div className={styles.calStat}><span>本月连续</span><b>{data.streak} 天</b></div>
              <div className={styles.calStat}><span>累计签到</span><b>{data.totalCheckins} 天</b></div>
            </article>
          </section>

          <section className={`${styles.tableCard} nx-fade`}>
            <div className={styles.thBar}><h3>签到记录</h3><span className="muted">近 {data.records.length} 次</span></div>
            {data.records.length ? (
              <div className={styles.tableWrap}><table><thead><tr><th>日期</th><th>获得额度</th></tr></thead><tbody>
                {data.records.map((record) => <tr key={record.date}><td className="mono-num">{record.date}</td><td className={`mono-num ${styles.rewardCell}`}>{record.rewardUsd}</td></tr>)}
              </tbody></table></div>
            ) : <div className="empty">还没有签到记录</div>}
          </section>
        </>
      )}
    </AppShell>
  );
}
