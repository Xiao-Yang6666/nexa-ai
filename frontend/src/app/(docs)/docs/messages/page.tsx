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
  Section,
} from '@/features/docs';
import type { CodePane, TocItem } from '@/features/docs';
import { RELAY_BASE } from '@/features/docs/model/relay-base';

export const metadata: Metadata = {
  title: 'Claude Messages API · Nexa·AI 文档',
  description: '通过 Anthropic Claude 原生 Messages 协议调用 Nexa·AI Relay。',
};

const TOC: TocItem[] = [
  { id: 'authentication', label: '认证', level: 2 },
  { id: 'request', label: '最小请求', level: 2 },
  { id: 'response', label: '响应', level: 2 },
  { id: 'stream', label: '流式响应', level: 2 },
];

const AUTH_PANES: CodePane[] = [
  {
    lang: 'text',
    label: 'Headers',
    code: `x-api-key: $NEXA_API_KEY
anthropic-version: 2023-06-01
content-type: application/json`,
  },
];

const REQUEST_PANES: CodePane[] = [
  {
    lang: 'curl',
    label: 'curl',
    code: `curl ${RELAY_BASE}/messages \\
  -H "x-api-key: $NEXA_API_KEY" \\
  -H "anthropic-version: 2023-06-01" \\
  -H "content-type: application/json" \\
  -d '{
    "model": "gpt-5.6",
    "max_tokens": 512,
    "messages": [{"role": "user", "content": "用一句话介绍 API 网关"}]
  }'`,
  },
];

const RESPONSE_PANES: CodePane[] = [
  {
    lang: 'json',
    label: '响应 JSON',
    code: `{
  "id": "msg_example",
  "type": "message",
  "role": "assistant",
  "content": [{
    "type": "text",
    "text": "API 网关把统一请求路由到已配置的模型服务。"
  }],
  "model": "gpt-5.6",
  "stop_reason": "end_turn",
  "usage": {"input_tokens": 12, "output_tokens": 18}
}`,
  },
];

const STREAM_REQUEST_PANES: CodePane[] = [
  {
    lang: 'curl',
    label: 'curl -N',
    code: `curl -N ${RELAY_BASE}/messages \\
  -H "x-api-key: $NEXA_API_KEY" \\
  -H "anthropic-version: 2023-06-01" \\
  -H "content-type: application/json" \\
  -d '{
    "model": "gpt-5.6",
    "max_tokens": 512,
    "stream": true,
    "messages": [{"role": "user", "content": "你好"}]
  }'`,
  },
  {
    lang: 'text',
    label: 'SSE 事件',
    code: `event: content_block_delta
data: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"你好"}}

event: message_stop
data: {"type":"message_stop"}`,
  },
];

export default function Page() {
  return (
    <DocsShell toc={TOC}>
      <Breadcrumb group="API 参考" page="Claude Messages" />
      <PageTitle>Claude Messages API</PageTitle>
      <Lede>
        使用 Anthropic Claude 原生 Messages 请求与响应格式调用当前模型池，流式响应采用 Claude 多事件 SSE。
      </Lede>
      <Endpoint method="POST" path={`${RELAY_BASE}/messages`} />

      <Section>
        <H2 id="authentication">认证</H2>
        <p>
          Claude 原生客户端使用 <code>x-api-key</code>。Relay 也接受{' '}
          <code>Authorization: Bearer</code>；两者均对应控制台创建的同一类 API Key。
        </p>
        <CodeBlock panes={AUTH_PANES} />
      </Section>

      <Section>
        <H2 id="request">最小请求</H2>
        <p>
          <code>model</code>、<code>messages</code> 和 <code>max_tokens</code> 必填。
          模型 ID 请以 <InlineLink href="/docs/models">模型列表 API</InlineLink> 为准。
        </p>
        <CodeBlock panes={REQUEST_PANES} />
        <Callout tone="info">
          <strong>客户端协议与模型系列是两个维度。</strong>
          Messages 请求可路由到当前 Key 有权访问的模型；若上游使用另一协议，Nexa 会在网关内转换。
        </Callout>
      </Section>

      <Section>
        <H2 id="response">响应</H2>
        <p>
          文本位于 <code>content</code> 数组的 <code>text</code> 内容块中；用量字段为{' '}
          <code>usage.input_tokens</code> 与 <code>usage.output_tokens</code>。
        </p>
        <CodeBlock panes={RESPONSE_PANES} />
      </Section>

      <Section>
        <H2 id="stream">流式响应</H2>
        <p>
          设置 <code>{'"stream": true'}</code> 后返回 <code>text/event-stream</code>，
          文本增量位于 <code>content_block_delta</code> 事件，<code>message_stop</code> 表示结束。
        </p>
        <CodeBlock panes={STREAM_REQUEST_PANES} />
      </Section>
    </DocsShell>
  );
}
