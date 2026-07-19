import type { Metadata } from 'next';
import { PublicShell } from '@/features/marketing';
import { PricingPage } from '@/features/billing';

export const metadata: Metadata = {
  title: '计费倍率 · Nexa AI',
  description:
    '从当前公开目录读取模型基础计费倍率与可见分组倍率，实际用量以调用日志为准。',
};

/** /pricing 路由：价格页（公开站外壳 + PricingPage）。 */
export default function Page() {
  return (
    <PublicShell active="pricing">
      <PricingPage />
    </PublicShell>
  );
}
