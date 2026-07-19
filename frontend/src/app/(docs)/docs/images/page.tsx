import type { Metadata } from 'next';
import {
  Breadcrumb,
  DocsShell,
  H2,
  InlineLink,
  Lede,
  PageTitle,
  Section,
} from '@/features/docs';
import type { TocItem } from '@/features/docs';

export const metadata: Metadata = {
  title: '图像 API 当前未开放 · Nexa·AI 文档',
  description: '当前没有可公开确认的图像模型与 API 合同。',
};

const TOC: TocItem[] = [{ id: 'status', label: '当前状态', level: 2 }];

export default function Page() {
  return (
    <DocsShell toc={TOC}>
      <Breadcrumb group="API 参考" page="图像 API" />
      <PageTitle>图像 API 当前未开放</PageTitle>
      <Lede>当前公共文档没有可验证的图像模型、请求参数或响应合同。</Lede>

      <Section>
        <H2 id="status">当前状态</H2>
        <p>
          请勿根据其他服务的接口格式推断 Nexa·AI 图像端点。可调用模型以{' '}
          <InlineLink href="/docs/models">模型列表 API</InlineLink> 和当前 Key/分组授权为准；
          在图像能力正式开放并完成验证后，本页会补充对应合同。
        </p>
      </Section>
    </DocsShell>
  );
}
