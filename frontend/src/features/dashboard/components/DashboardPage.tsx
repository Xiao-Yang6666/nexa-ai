'use client';

import Link from 'next/link';
import { AppShell } from '@/features/shell';
import type {
  DashboardLatencySample,
  DashboardModelSlice,
  DashboardTrendPoint,
} from '../model/dashboard.model';
import { useDashboard } from '../model/dashboard.model';
import styles from './DashboardPage.module.css';

function TrendChart({ points }: { points: DashboardTrendPoint[] }) {
  const width = 720;
  const height = 240;
  const pad = { left: 44, right: 14, top: 14, bottom: 34 };
  const innerWidth = width - pad.left - pad.right;
  const innerHeight = height - pad.top - pad.bottom;
  const max = Math.max(1, ...points.map((point) => point.calls));
  const x = (index: number) => pad.left + index * (innerWidth / Math.max(points.length - 1, 1));
  const y = (value: number) => pad.top + innerHeight - (value / max) * innerHeight;
  const polyline = points.map((point, index) => `${x(index)},${y(point.calls)}`).join(' ');

  return (
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="近 30 天真实调用量趋势">
      {[0, 1, 2, 3, 4].map((step) => {
        const value = Math.round((max * step) / 4);
        const lineY = y(value);
        return (
          <g key={step}>
            <line x1={pad.left} y1={lineY} x2={width - pad.right} y2={lineY} stroke="var(--chart-grid)" />
            <text className={styles.axisText} x={pad.left - 8} y={lineY + 4} textAnchor="end">
              {value.toLocaleString()}
            </text>
          </g>
        );
      })}
      {points.map((point, index) =>
        index % 5 === 0 || index === points.length - 1 ? (
          <text key={point.date} className={styles.axisText} x={x(index)} y={height - 9} textAnchor="middle">
            {point.label}
          </text>
        ) : null,
      )}
      <polyline
        points={polyline}
        fill="none"
        stroke="var(--chart-1)"
        strokeWidth="2.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {points.map((point, index) => (
        <circle key={point.date} cx={x(index)} cy={y(point.calls)} r="2.5" fill="var(--color-bg-elevated)" stroke="var(--chart-1)">
          <title>{`${point.date}：${point.calls.toLocaleString()} 次`}</title>
        </circle>
      ))}
    </svg>
  );
}

function Distribution({ slices }: { slices: DashboardModelSlice[] }) {
  const total = slices.reduce((sum, slice) => sum + slice.calls, 0);
  let offset = 0;
  return (
    <div className={styles.distribution}>
      <div
        className={styles.donut}
        aria-label={`近 30 天模型调用分布，共 ${total.toLocaleString()} 次`}
        role="img"
        style={{
          background: slices.length
            ? `conic-gradient(${slices.map((slice) => {
                const start = offset;
                offset += slice.share;
                return `var(${slice.color}) ${start}% ${offset}%`;
              }).join(', ')})`
            : 'var(--color-surface-sunken)',
        }}
      >
        <div>
          <strong>{total.toLocaleString()}</strong>
          <span>次调用</span>
        </div>
      </div>
      <div className={styles.modelLegend}>
        {slices.map((slice) => (
          <div key={slice.name}>
            <i style={{ background: `var(${slice.color})` }} />
            <span title={slice.name}>{slice.name}</span>
            <b>{slice.share}%</b>
          </div>
        ))}
      </div>
    </div>
  );
}

function LatencyBars({ samples }: { samples: DashboardLatencySample[] }) {
  const max = Math.max(1, ...samples.map((sample) => sample.averageMs));
  return (
    <div className={styles.latencyList}>
      {samples.map((sample) => (
        <div className={styles.latencyRow} key={sample.model}>
          <div className={styles.latencyMeta}>
            <span title={sample.model}>{sample.model}</span>
            <b>{sample.averageMs.toLocaleString()} ms</b>
          </div>
          <div className={styles.latencyTrack} aria-hidden="true">
            <i style={{ width: `${Math.max(3, (sample.averageMs / max) * 100)}%` }} />
          </div>
          <small>{sample.samples} 个最近样本</small>
        </div>
      ))}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className={styles.loading} aria-label="正在加载仪表盘">
      <div className={styles.loadingKpis}>{Array.from({ length: 4 }, (_, index) => <i key={index} />)}</div>
      <div className={styles.loadingPanels}><i /><i /></div>
      <i className={styles.loadingTable} />
    </div>
  );
}

export function DashboardPage() {
  const dashboard = useDashboard();
  const data = dashboard.data;

  return (
    <AppShell activeId="dashboard" title="仪表盘" crumb={['控制台', '仪表盘']}>
      {dashboard.isLoading ? <DashboardSkeleton /> : null}
      {dashboard.isError ? (
        <section className={styles.statePanel} role="alert">
          <h2>仪表盘暂时无法加载</h2>
          <p>账户或用量服务未返回数据，请稍后重试。</p>
          <button className="btn btn-sec" type="button" onClick={() => dashboard.refetch()}>重试</button>
        </section>
      ) : null}
      {data ? (
        <>
          <section className={styles.kpiRow} aria-label="账户用量概览">
            <div className={styles.kpi}><span>{data.periodLabel}调用</span><strong>{data.periodCalls.toLocaleString()}</strong></div>
            <div className={styles.kpi}><span>{data.periodLabel}消费</span><strong>{data.periodSpendUsd}</strong></div>
            <div className={styles.kpi}><span>当前余额</span><strong>{data.balanceUsd}</strong></div>
            <div className={styles.kpi}><span>累计请求</span><strong>{data.totalRequests.toLocaleString()}</strong></div>
          </section>

          <section className={styles.chartGrid}>
            <article className={styles.panel}>
              <header><div><h2>每日调用趋势</h2><p>{data.periodLabel}，按真实请求数聚合</p></div></header>
              {data.periodCalls > 0 ? <TrendChart points={data.trend} /> : <div className={styles.emptyChart}>这段时间还没有调用记录</div>}
            </article>
            <article className={styles.panel}>
              <header><div><h2>模型调用分布</h2><p>仅展示对外公开模型名称</p></div></header>
              {data.modelDistribution.length ? <Distribution slices={data.modelDistribution} /> : <div className={styles.emptyChart}>暂无模型用量数据</div>}
            </article>
          </section>

          <section className={styles.panel}>
            <header className={styles.panelHeader}>
              <div><h2>最近观测延迟</h2><p>按最近调用样本计算平均值，不代表全量分位数</p></div>
            </header>
            {data.latencySamples.length ? <LatencyBars samples={data.latencySamples} /> : <div className={styles.emptyChart}>暂无可用延迟样本</div>}
          </section>

          <section className={styles.tablePanel}>
            <header className={styles.tableHeader}><h2>最近调用</h2><Link href="/usage">查看全部用量</Link></header>
            {data.recentCalls.length ? (
              <div className={styles.tableWrap}>
                <table>
                  <thead><tr><th>时间</th><th>模型</th><th>Tokens</th><th>费用</th><th>延迟</th><th>状态</th></tr></thead>
                  <tbody>
                    {data.recentCalls.map((call) => (
                      <tr key={`${call.id}-${call.time}`}>
                        <td className="mono-num">{call.time}</td>
                        <td className={styles.modelName}>{call.model}</td>
                        <td className="mono-num">{call.tokens.toLocaleString()}</td>
                        <td className="mono-num">{call.feeUsd}</td>
                        <td className="mono-num">{call.latencyMs === null ? '—' : `${call.latencyMs.toLocaleString()} ms`}</td>
                        <td><span className={`badge ${call.ok ? 'b-suc' : 'b-dan'}`}>{call.ok ? '成功' : '失败'}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <div className={styles.emptyTable}>暂无调用记录。你可以先在 Web Chat 发起一次对话。</div>}
          </section>
        </>
      ) : null}
    </AppShell>
  );
}
