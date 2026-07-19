import type { Metadata } from 'next';
import { AuthSplitLayout, LoginForm } from '@/features/account';

export const metadata: Metadata = {
  title: '登录 · Nexa AI',
  description: '登录 Nexa AI，继续对话或进入开发者控制台。',
};

/**
 * /login 路由：登录页（web-public/login）。
 * 左右分栏壳 AuthSplitLayout（品牌光束侧 + 玻璃卡）+ LoginForm（接 openapi mock）。
 */
export default function Page() {
  return (
    <AuthSplitLayout>
      <LoginForm />
    </AuthSplitLayout>
  );
}
