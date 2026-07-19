import type { Metadata } from 'next';
import { PublicShell } from '@/features/marketing';
import { ModelsPage } from '@/features/model';

export const metadata: Metadata = {
  title: '模型广场 · Nexa AI',
  description:
    '查看当前上架的公开模型与计费倍率，通过统一入口调用。',
};

/** /models 路由：模型广场页（公开站外壳 + ModelsPage）。 */
export default function Page() {
  return (
    <PublicShell active="models">
      <ModelsPage />
    </PublicShell>
  );
}
