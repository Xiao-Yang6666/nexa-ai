import type { Metadata } from 'next';
import { ModelsAdminPage } from '@/features/model';

export const metadata: Metadata = {
  title: 'Nexa·AI 管理后台 · 模型广场',
  description: '管理后台模型广场：配置模型商品、基准价倍率和价格与供货组。',
};

/** /admin/models 路由：模型广场管理页。 */
export default function Page() {
  return <ModelsAdminPage />;
}
