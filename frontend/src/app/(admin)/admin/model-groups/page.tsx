import type { Metadata } from 'next';
import { ModelGroupsPage } from '@/features/modelgroup';

export const metadata: Metadata = {
  title: 'Nexa·AI 管理后台 · 价格与供货组',
  description: '管理后台价格与供货组：配置可售模型、售价倍率、供应账号池和访问策略。',
};

/** /admin/model-groups 路由：价格与供货组管理页。 */
export default function Page() {
  return <ModelGroupsPage />;
}
