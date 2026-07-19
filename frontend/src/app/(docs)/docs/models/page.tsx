import type { Metadata } from 'next';
import {
  Breadcrumb,
  Callout,
  CodeBlock,
  DocsShell,
  Endpoint,
  H2,
  H3,
  InlineLink,
  Lede,
  PageTitle,
  ParamTable,
  Section,
} from '@/features/docs';
import type { CodePane, TocItem } from '@/features/docs';
import { RELAY_BASE } from '@/features/docs/model/relay-base';

export const metadata: Metadata = {
  title: '模型列表 API · Nexa·AI 文档',
  description: '读取当前已启用并公开上架的模型 ID。',
};

const TOC: TocItem[] = [
  { id: 'endpoint', label: '端点', level: 2 },
  { id: 'request', label: '请求示例', level: 2 },
  { id: 'response', label: '响应', level: 2 },
  { id: 'response-fields', label: '响应字段', level: 3 },
  { id: 'authorization', label: '授权边界', level: 2 },
];

const REQUEST_PANES: CodePane[] = [
  {
    lang: 'curl',
    label: 'curl',
    code: `curl ${RELAY_BASE}/models \\
  -H "Authorization: Bearer $NEXA_API_KEY"`,
  },
  {
    lang: 'python',
    label: 'Python',
    code: `import os
from openai import OpenAI

client = OpenAI(
    base_url="${RELAY_BASE}",
    api_key=os.environ["NEXA_API_KEY"],
)

for model in client.models.list().data:
    print(model.id)`,
  },
  {
    lang: 'node',
    label: 'Node.js',
    code: `import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "${RELAY_BASE}",
  apiKey: process.env.NEXA_API_KEY,
});

const models = await client.models.list();
for (const model of models.data) {
  console.log(model.id);
}`,
  },
];

const RESPONSE_PANES: CodePane[] = [
  {
    lang: 'json',
    label: '响应示例',
    code: `{
  "object": "list",
  "data": [
    {
      "id": "gpt-5.6",
      "object": "model",
      "created": 1784073600,
      "owned_by": "nexa"
    },
    {
      "id": "gpt-5.6-sol",
      "object": "model",
      "created": 1784073600,
      "owned_by": "nexa"
    }
  ]
}`,
  },
];

export default function Page() {
  return (
    <DocsShell toc={TOC}>
      <Breadcrumb group="API 参考" page="模型列表 API" />
      <PageTitle>模型列表 API</PageTitle>
      <Lede>
        返回当前已启用并公开上架的模型名称。目录由运行时配置生成，不应把文档示例当作固定模型清单。
      </Lede>

      <Section>
        <H2 id="endpoint">端点</H2>
        <Endpoint method="GET" path={`${RELAY_BASE}/models`} />
        <p>
          请求没有正文，需要在 <code>Authorization</code> 头携带有效的 Bearer Token。参见{' '}
          <InlineLink href="/docs/authentication">认证说明</InlineLink>。
        </p>
      </Section>

      <Section>
        <H2 id="request">请求示例</H2>
        <CodeBlock panes={REQUEST_PANES} />
      </Section>

      <Section>
        <H2 id="response">响应</H2>
        <p>
          <code>data</code> 包含当前公开模型对象。以下仅展示 <code>gpt-5.6</code> 系列的示例结构；
          实际项目可能返回不同数量和名称。
        </p>
        <H3 id="response-fields">响应字段</H3>
        <ParamTable rows={[
          { name: 'object', type: 'string', desc: <>固定为 <code>list</code>。</> },
          { name: 'data', type: 'array', desc: '已启用公开模型的对象数组。' },
          { name: 'data[].id', type: 'string', desc: '公开模型 ID，可写入 Chat Completions 的 model 字段。' },
          { name: 'data[].object', type: 'string', desc: <>固定为 <code>model</code>。</> },
          { name: 'data[].created', type: 'integer', desc: '列表响应生成时使用的 Unix 秒时间戳。' },
          { name: 'data[].owned_by', type: 'string', desc: <>固定为 <code>nexa</code>。</> },
        ]} />
        <CodeBlock panes={RESPONSE_PANES} />
      </Section>

      <Section>
        <H2 id="authorization">授权边界</H2>
        <Callout tone="info">
          <strong>出现在列表中不等于当前 Key 一定可调用。</strong>该端点列出全局已启用的公开模型；
          最终调用还会检查 API Key 的模型限制、端点限制以及所属分组的访问授权。
        </Callout>
      </Section>
    </DocsShell>
  );
}
