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
  title: 'Embeddings 当前未开放 · Nexa·AI 文档',
  description: '当前公共模型目录没有已确认开放的 Embeddings 模型。',
};

const TOC: TocItem[] = [{ id: 'status', label: '当前状态', level: 2 }];

export default function Page() {
  return (
    <DocsShell toc={TOC}>
      <Breadcrumb group="API 参考" page="Embeddings" />
      <PageTitle>Embeddings 当前未开放</PageTitle>
      <Lede>当前公共模型目录没有已确认开放的 Embeddings 模型，因此本页不发布请求示例或参数承诺。</Lede>

      <Section>
        <H2 id="status">当前状态</H2>
        <p>
          可调用模型以 <InlineLink href="/docs/models">模型列表 API</InlineLink> 和当前 Key/分组授权为准。
          在 Embeddings 模型上架并完成端到端验证后，本页会补充正式合同。
        </p>
      </Section>
    </DocsShell>
  );
}
