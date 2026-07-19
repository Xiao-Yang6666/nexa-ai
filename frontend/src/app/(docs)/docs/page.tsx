import type { Metadata } from 'next';
import {
  Breadcrumb,
  Callout,
  CodeBlock,
  DocsShell,
  H2,
  H3,
  InlineLink,
  Lede,
  PageTitle,
  Section,
  Step,
  Steps,
} from '@/features/docs';
import type { CodePane, TocItem } from '@/features/docs';
import { RELAY_BASE } from '@/features/docs/model/relay-base';

export const metadata: Metadata = {
  title: '快速开始 · Nexa·AI 文档',
  description: '使用 API Key 调用 Nexa·AI 的 OpenAI Chat Completions 或 Anthropic Claude Messages 端点。',
};

const TOC: TocItem[] = [
  { id: 'intro', label: '接入范围', level: 2 },
  { id: 'steps', label: '开始调用', level: 2 },
  { id: 'step-key', label: '创建 API Key', level: 3 },
  { id: 'step-base', label: '设置 Relay 地址', level: 3 },
  { id: 'step-request', label: '发送请求', level: 3 },
  { id: 'step-response', label: '读取响应', level: 3 },
  { id: 'next', label: '继续阅读', level: 2 },
];

const FIRST_REQUEST_PANES: CodePane[] = [
  {
    lang: 'curl',
    label: 'curl',
    code: `curl ${RELAY_BASE}/chat/completions \\
  -H "Authorization: Bearer $NEXA_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "gpt-5.6",
    "messages": [{"role": "user", "content": "用一句话介绍 API 网关"}]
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
    messages=[{"role": "user", "content": "用一句话介绍 API 网关"}],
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
  messages: [{ role: "user", content: "用一句话介绍 API 网关" }],
});
console.log(response.choices[0].message.content);`,
  },
];

const RESPONSE_JSON_PANES: CodePane[] = [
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
      "content": "API 网关把统一请求路由到已配置的模型服务。"
    },
    "finish_reason": "stop"
  }],
  "usage": {
    "prompt_tokens": 12,
    "completion_tokens": 18,
    "total_tokens": 30
  }
}`,
  },
];

export default function Page() {
  return (
    <DocsShell toc={TOC}>
      <Breadcrumb group="入门" page="快速开始" />
      <PageTitle>快速开始</PageTitle>
      <Lede>
        通过一个 Relay 地址使用 OpenAI Chat Completions 或 Anthropic Claude Messages。
        模型池由当前环境配置，每次调用仍受 API Key 和分组授权约束。
      </Lede>

      <Section>
        <H2 id="intro">接入范围</H2>
        <p>
          当前 Relay 提供 <code>/v1/chat/completions</code> 与 <code>/v1/messages</code> 两种聊天协议入口，
          并通过 <code>/v1/models</code> 返回当前模型目录。请先读取模型列表，再把返回的模型 ID 写入请求。
        </p>
        <ul>
          <li>同一 Relay 地址承接 OpenAI 与 Claude 原生请求。</li>
          <li>API Key 携带分组、模型和端点授权。</li>
          <li>网关记录上游返回的 Token 用量与请求级调用日志。</li>
        </ul>
      </Section>

      <Section>
        <H2 id="steps">开始调用</H2>
        <Steps>
          <Step>
            <H3 id="step-key">创建 API Key</H3>
            <p>
              在控制台的 <InlineLink href="/dashboard">API Keys</InlineLink> 页面创建 Key。
              Key 形如 <code>sk-...</code>，仅在服务端环境变量中保存。
            </p>
          </Step>

          <Step>
            <H3 id="step-base">设置 Relay 地址</H3>
            <p>当前文档构建使用以下 Relay 根地址：</p>
            <CodeBlock panes={[{ lang: 'text', label: 'Relay base', code: RELAY_BASE }]} />
          </Step>

          <Step>
            <H3 id="step-request">发送请求</H3>
            <p>
              以下使用 OpenAI Chat Completions 协议，并以 <code>gpt-5.6</code> 作为当前示例。
              它不是固定目录承诺，部署环境中的实际模型请以{' '}
              <InlineLink href="/docs/models">模型列表 API</InlineLink> 为准。
            </p>
            <CodeBlock panes={FIRST_REQUEST_PANES} />
          </Step>

          <Step>
            <H3 id="step-response">读取响应</H3>
            <p>
              非流式响应的正文位于 <code>choices[0].message.content</code>。若上游返回用量，
              <code>usage</code> 会包含输入、输出与总 Token 数。
            </p>
            <CodeBlock panes={RESPONSE_JSON_PANES} />
          </Step>
        </Steps>

        <Callout tone="info">
          <strong>示例只覆盖已验证的常用调用。</strong>不同模型支持的可选参数可能不同；提交生产请求前，
          请按当前模型能力验证参数与返回字段。
        </Callout>
      </Section>

      <Section>
        <H2 id="next">继续阅读</H2>
        <ul>
          <li><InlineLink href="/docs/authentication">认证说明</InlineLink>：Key 的有效性与授权边界。</li>
          <li><InlineLink href="/docs/chat-completions">聊天补全 API</InlineLink>：非流式与 SSE 示例。</li>
          <li><InlineLink href="/docs/messages">Claude Messages API</InlineLink>：原生请求与多事件 SSE 示例。</li>
          <li><InlineLink href="/docs/models">模型列表 API</InlineLink>：读取当前已上架模型。</li>
        </ul>
      </Section>
    </DocsShell>
  );
}
