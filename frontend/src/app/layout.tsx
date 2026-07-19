import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Providers } from './providers';
import './globals.css';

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
  return (
    <html lang="zh-CN" data-theme="teal">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
