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
  title: '公开限流合同当前未开放 · Nexa·AI 文档',
  description: '当前没有面向调用方发布的固定速率限制与响应头合同。',
};

const TOC: TocItem[] = [{ id: 'status', label: '当前状态', level: 2 }];

export default function Page() {
  return (
    <DocsShell toc={TOC}>
      <Breadcrumb group="运行约定" page="限流说明" />
      <PageTitle>公开限流合同当前未开放</PageTitle>
      <Lede>当前版本没有面向调用方发布的固定请求速率、Token 速率或限流响应头合同。</Lede>

      <Section>
        <H2 id="status">当前状态</H2>
        <p>
          客户端应处理非 2xx 响应并为网络或上游临时故障设置有上限的退避重试，
          但不要依赖未在正式合同中声明的配额数字、错误码或响应头。
        </p>
      </Section>
    </DocsShell>
  );
}
