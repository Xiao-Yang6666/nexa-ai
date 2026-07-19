import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Providers } from './providers';
import './globals.css';
import '../features/account/components/auth.global.css';

export const metadata: Metadata = {
  title: 'Nexa AI - AI 对话与开发者平台',
  description:
    '在浏览器中使用 AI 对话，并通过 OpenAI 兼容与 Anthropic 兼容 API 接入当前可用模型。',
};

/**
 * 根布局。公开站为深色门面（hd-bg），故 html 不挂 data-scheme（保持默认浅色 token，
 * 深色由各门面页 body 自管），应用区页面（console/admin）后续挂 data-scheme=dark。
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  const themeBootstrap = `
    (() => {
      try {
        const publicPaths = ['/', '/models', '/pricing', '/ranking', '/login', '/register', '/agreement', '/privacy'];
        const path = window.location.pathname;
        if (!publicPaths.includes(path)) return;
        const saved = localStorage.getItem('nexa-public-theme');
        const theme = saved === 'light' || saved === 'dark'
          ? saved
          : (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
        document.documentElement.dataset.publicPage = '1';
        document.documentElement.dataset.publicTheme = theme;
      } catch (_) {}
    })();
  `;

  return (
    <html lang="zh-CN" data-theme="teal" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeBootstrap }} /></head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
