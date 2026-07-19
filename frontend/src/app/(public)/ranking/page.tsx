import type { Metadata } from 'next';
import { PublicShell } from '@/features/marketing';
import { RankingPage } from '@/features/ranking';

export const metadata: Metadata = {
  title: '调用用量榜 · Nexa AI',
  description:
    '按选择周期聚合网关调用日志，展示公开模型的调用用量排名。',
};

/** /ranking 路由：模型排行榜页（公开站外壳 + RankingPage）。 */
export default function Page() {
  return (
    <PublicShell active="ranking">
      <RankingPage />
    </PublicShell>
  );
}
