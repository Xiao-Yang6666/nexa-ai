import type { Metadata } from 'next';
import {
  Breadcrumb,
  Callout,
  CodeBlock,
  DocsShell,
  H2,
  InlineLink,
  Lede,
  PageTitle,
  Section,
} from '@/features/docs';
import type { CodePane, TocItem } from '@/features/docs';
import { RELAY_BASE } from '@/features/docs/model/relay-base';

export const metadata: Metadata = {
  title: 'SDK 使用 · Nexa·AI 文档',
  description: '使用可配置 base URL 的 Python 与 Node.js 客户端调用常用 Nexa·AI Relay 端点。',
};

const TOC: TocItem[] = [
  { id: 'scope', label: '适用范围', level: 2 },
  { id: 'python', label: 'Python', level: 2 },
  { id: 'node', label: 'Node.js', level: 2 },
];

const PYTHON_PANES: CodePane[] = [
  { lang: 'bash', label: '安装', code: 'pip install openai' },
  {
    lang: 'python',
    label: '调用',
    code: `import os
from openai import OpenAI

client = OpenAI(
    base_url="${RELAY_BASE}",
    api_key=os.environ["NEXA_API_KEY"],
)

models = client.models.list()
print([model.id for model in models.data])

response = client.chat.completions.create(
    model="gpt-5.6",
    messages=[{"role": "user", "content": "你好"}],
)
print(response.choices[0].message.content)`,
  },
];

const NODE_PANES: CodePane[] = [
  { lang: 'bash', label: '安装', code: 'npm install openai' },
  {
    lang: 'node',
    label: '调用',
    code: `import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "${RELAY_BASE}",
  apiKey: process.env.NEXA_API_KEY,
});

const models = await client.models.list();
console.log(models.data.map((model) => model.id));

const response = await client.chat.completions.create({
  model: "gpt-5.6",
  messages: [{ role: "user", content: "你好" }],
});
console.log(response.choices[0].message.content);`,
  },
];

export default function Page() {
  return (
    <DocsShell toc={TOC}>
      <Breadcrumb group="资源" page="SDK 使用" />
      <PageTitle>SDK 使用</PageTitle>
      <Lede>
        对支持自定义 base URL 的客户端，可复用其 Models 与 Chat Completions 常用调用方式。
        本页不代表 Nexa·AI 支持客户端中的全部 OpenAI API。
      </Lede>

      <Section>
        <H2 id="scope">适用范围</H2>
        <p>
          当前示例只覆盖 <InlineLink href="/docs/models">Models</InlineLink> 和{' '}
          <InlineLink href="/docs/chat-completions">Chat Completions</InlineLink>。
          请把客户端 base URL 设置为 <code>{RELAY_BASE}</code>，并通过环境变量提供 <code>sk-...</code> Key。
        </p>
        <Callout tone="info">
          <strong>先查询模型目录。</strong><code>gpt-5.6</code> 是当前文档示例，不是固定上架承诺。
          生产调用应选择 <code>/v1/models</code> 当前返回且 Key/分组已授权的模型。
        </Callout>
      </Section>

      <Section>
        <H2 id="python">Python</H2>
        <CodeBlock panes={PYTHON_PANES} />
      </Section>

      <Section>
        <H2 id="node">Node.js</H2>
        <CodeBlock panes={NODE_PANES} />
      </Section>
    </DocsShell>
  );
}
