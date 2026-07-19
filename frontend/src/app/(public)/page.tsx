import type { Metadata } from 'next';
import { PublicShell, HomeHero } from '@/features/marketing';

export const metadata: Metadata = {
  title: 'Nexa AI - 一个入口，连接更合适的模型',
  description:
    '统一接入 OpenAI 与 Anthropic 兼容协议，智能路由模型，也可直接在网页中开始 AI 对话。',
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
