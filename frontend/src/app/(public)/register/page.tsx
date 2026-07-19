import type { Metadata } from 'next';
import { AuthSplitLayout, RegisterForm } from '@/features/account';

export const metadata: Metadata = {
  title: '注册 · Nexa AI',
  description: '创建 Nexa AI 账号，通过统一入口调用模型广场当前上架的模型。',
};

/**
 * /register 路由：注册页（web-public/register）。
 * 左右分栏壳 AuthSplitLayout（品牌光束侧 + 玻璃卡）+ RegisterForm（接 openapi mock）。
 */
export default function Page() {
  return (
    <AuthSplitLayout>
      <RegisterForm />
    </AuthSplitLayout>
  );
}
