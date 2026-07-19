import type { Metadata } from 'next';
import {
  Breadcrumb,
  Callout,
  CodeBlock,
  DocsShell,
  Endpoint,
  H2,
  InlineLink,
  Lede,
  PageTitle,
  ParamTable,
  Section,
} from '@/features/docs';
import type { CodePane, TocItem } from '@/features/docs';
import { RELAY_BASE } from '@/features/docs/model/relay-base';

export const metadata: Metadata = {
  title: '聊天补全 API · Nexa·AI 文档',
  description: '调用 Nexa·AI 的 OpenAI 风格 Chat Completions 端点与 SSE 流式响应。',
};

const TOC: TocItem[] = [
  { id: 'endpoint', label: '端点', level: 2 },
  { id: 'request', label: '请求示例', level: 2 },
  { id: 'params', label: '核心参数', level: 2 },
  { id: 'response', label: '非流式响应', level: 2 },
  { id: 'stream', label: 'SSE 流式响应', level: 2 },
];

const REQUEST_PANES: CodePane[] = [
  {
    lang: 'curl',
    label: 'curl',
    code: `curl ${RELAY_BASE}/chat/completions \\
  -H "Authorization: Bearer $NEXA_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "gpt-5.6",
    "messages": [
      {"role": "system", "content": "回答要简洁。"},
      {"role": "user", "content": "什么是模型路由？"}
    ]
  }'`,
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

response = client.chat.completions.create(
    model="gpt-5.6",
    messages=[
        {"role": "system", "content": "回答要简洁。"},
        {"role": "user", "content": "什么是模型路由？"},
    ],
)
print(response.choices[0].message.content)`,
  },
  {
    lang: 'node',
    label: 'Node.js',
    code: `import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "${RELAY_BASE}",
  apiKey: process.env.NEXA_API_KEY,
});

const response = await client.chat.completions.create({
  model: "gpt-5.6",
  messages: [
    { role: "system", content: "回答要简洁。" },
    { role: "user", content: "什么是模型路由？" },
  ],
});
console.log(response.choices[0].message.content);`,
  },
];

const RESPONSE_PANES: CodePane[] = [
  {
    lang: 'json',
    label: '响应示例',
    code: `{
  "id": "chatcmpl-example",
  "object": "chat.completion",
  "model": "gpt-5.6",
  "choices": [{
    "index": 0,
    "message": {
      "role": "assistant",
      "content": "模型路由根据可调度状态、优先级和权重选择可用账号。"
    },
    "finish_reason": "stop"
  }],
  "usage": {
    "prompt_tokens": 20,
    "completion_tokens": 24,
    "total_tokens": 44
  }
}`,
  },
];

const STREAM_PANES: CodePane[] = [
  {
    lang: 'curl',
    label: 'curl',
    code: `curl -N ${RELAY_BASE}/chat/completions \\
  -H "Authorization: Bearer $NEXA_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "gpt-5.6",
    "messages": [{"role": "user", "content": "数到三"}],
    "stream": true
  }'`,
  },
  {
    lang: 'python',
    label: 'Python',
    code: `stream = client.chat.completions.create(
    model="gpt-5.6",
    messages=[{"role": "user", "content": "数到三"}],
    stream=True,
)

for chunk in stream:
    content = chunk.choices[0].delta.content or ""
    print(content, end="", flush=True)`,
  },
  {
    lang: 'node',
    label: 'Node.js',
    code: `const stream = await client.chat.completions.create({
  model: "gpt-5.6",
  messages: [{ role: "user", content: "数到三" }],
  stream: true,
});

for await (const chunk of stream) {
  process.stdout.write(chunk.choices[0].delta.content ?? "");
}`,
  },
];

export default function Page() {
  return (
    <DocsShell toc={TOC}>
      <Breadcrumb group="API 参考" page="聊天补全 API" />
      <PageTitle>聊天补全 API</PageTitle>
      <Lede>
        向当前已上架模型发送对话消息。网关负责 Key 与分组授权、账号路由、上游转发、Token
        用量记录和调用日志。
      </Lede>

      <Section>
        <H2 id="endpoint">端点</H2>
        <Endpoint method="POST" path={`${RELAY_BASE}/chat/completions`} />
        <p>
          请求头需携带有效的 Bearer Token，正文使用 JSON。模型 ID 请从{' '}
          <InlineLink href="/docs/models">模型列表 API</InlineLink> 获取。
        </p>
      </Section>

      <Section>
        <H2 id="request">请求示例</H2>
        <p>
          <code>gpt-5.6</code> 仅作为当前示例；实际目录和 Key 可访问范围由运行时配置决定。
        </p>
        <CodeBlock panes={REQUEST_PANES} />
      </Section>

      <Section>
        <H2 id="params">核心参数</H2>
        <ParamTable rows={[
          {
            name: 'model',
            type: 'string',
            required: true,
            desc: <>当前公开模型 ID。调用前通过 <InlineLink href="/docs/models">模型列表</InlineLink> 查询。</>,
          },
          {
            name: 'messages',
            type: 'array',
            required: true,
            desc: <>对话消息数组；常用字段为 <code>role</code> 与 <code>content</code>。</>,
          },
          {
            name: 'stream',
            type: 'boolean',
            desc: <>设为 <code>true</code> 时使用 SSE 逐块返回。</>,
          },
        ]} />
        <Callout tone="info">
          <strong>可选参数以模型实际支持为准。</strong>采样、工具调用和结构化输出等字段会随模型与上游能力变化。
          网关不会承诺静默忽略不支持的参数，客户端应处理参数错误。
        </Callout>
      </Section>

      <Section>
        <H2 id="response">非流式响应</H2>
        <p>
          模型回复通常位于 <code>choices[0].message.content</code>。若上游报告用量，网关会记录并返回对应的{' '}
          <code>usage</code> 字段。
        </p>
        <CodeBlock panes={RESPONSE_PANES} />
      </Section>

      <Section>
        <H2 id="stream">SSE 流式响应</H2>
        <p>
          设置 <code>{'"stream": true'}</code> 后，响应类型为 <code>text/event-stream</code>。
          增量内容通常位于 <code>choices[0].delta.content</code>；终止方式与附加字段以当前模型响应为准。
        </p>
        <CodeBlock panes={STREAM_PANES} />
      </Section>
    </DocsShell>
  );
}
