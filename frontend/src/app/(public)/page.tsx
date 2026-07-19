import type { Metadata } from 'next';
import { PublicShell, HomeHero } from '@/features/marketing';

export const metadata: Metadata = {
  title: 'Nexa AI - 和你需要的模型对话',
  description:
    '在网页中直接开始对话，也可通过兼容协议接入当前模型目录。',
};

/**
 * / 路由：公开站首页（web-public/home）。
 * 统一外壳 PublicShell（玻璃导航 + 页脚）+ HomeHero（巨字主视觉 hero + 信任行）。
 */
export default function Page() {
  return (
    <PublicShell active="">
      <HomeHero />
    </PublicShell>
  );
}
