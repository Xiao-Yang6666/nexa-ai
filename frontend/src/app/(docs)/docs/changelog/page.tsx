import type { Metadata } from 'next';
import {
  Breadcrumb,
  DocsShell,
  H2,
  Lede,
  PageTitle,
  Section,
} from '@/features/docs';
import type { TocItem } from '@/features/docs';

export const metadata: Metadata = {
  title: '更新记录 · Nexa·AI 文档',
  description: '当前暂无经过发布流程确认的公开更新记录。',
};

const TOC: TocItem[] = [{ id: 'status', label: '当前状态', level: 2 }];

export default function Page() {
  return (
    <DocsShell toc={TOC}>
      <Breadcrumb group="资源" page="更新记录" />
      <PageTitle>更新记录</PageTitle>
      <Lede>当前暂无经过发布流程确认的公开更新记录。</Lede>

      <Section>
        <H2 id="status">当前状态</H2>
        <p>模型与供应配置会动态调整。当前可调用模型请以模型目录为准，接口变更将在验证后发布。</p>
      </Section>
    </DocsShell>
  );
}
