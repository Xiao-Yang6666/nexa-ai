import type { Metadata } from 'next';
import {
  Breadcrumb,
  Callout,
  CodeBlock,
  DocsShell,
  DocTable,
  H2,
  Lede,
  PageTitle,
  Section,
} from '@/features/docs';
import type { CodePane, TocItem } from '@/features/docs';

export const metadata: Metadata = {
  title: '错误响应 · Nexa·AI 文档',
  description: 'Nexa·AI Relay 的本地错误信封、API Key 认证失败和客户端处理边界。',
};

const TOC: TocItem[] = [
  { id: 'relay-envelope', label: 'Relay 错误信封', level: 2 },
  { id: 'auth-envelope', label: '认证失败', level: 2 },
  { id: 'statuses', label: '常见状态', level: 2 },
  { id: 'handling', label: '处理建议', level: 2 },
];

const RELAY_ERROR: CodePane[] = [
  {
    lang: 'json',
    label: 'Relay 本地错误',
    code: `{
  "error": {
    "type": "invalid_request_error",
    "message": "model is required",
    "code": "INVALID_RELAY_PARAMETER"
  }
}`,
  },
];

const AUTH_ERROR: CodePane[] = [
  {
    lang: 'json',
    label: '401 认证失败',
    code: `{
  "success": false,
  "message": "invalid api key",
  "data": null
}`,
  },
];

export default function Page() {
  return (
    <DocsShell toc={TOC}>
      <Breadcrumb group="运行约定" page="错误响应" />
      <PageTitle>错误响应</PageTitle>
      <Lede>
        Relay 本地校验与路由错误使用结构化信封；API Key 认证失败使用统一 401 信封。
        非流式上游响应可能保留上游状态与正文，客户端需要同时检查 HTTP 状态。
      </Lede>

      <Section>
        <H2 id="relay-envelope">Relay 错误信封</H2>
        <p>
          网关自身产生的 Relay 错误通常位于 <code>error</code> 对象中。
          <code>type</code> 表示错误类别，<code>message</code> 提供可读说明，
          <code>code</code> 在该错误有领域代码时返回。
        </p>
        <CodeBlock panes={RELAY_ERROR} />
      </Section>

      <Section>
        <H2 id="auth-envelope">认证失败</H2>
        <p>
          Key 缺失、无效、禁用、过期或无可用额度时，认证过滤器返回 <code>401</code>。
          为避免泄露 Key 状态，响应不会区分具体原因。
        </p>
        <CodeBlock panes={AUTH_ERROR} />
      </Section>

      <Section>
        <H2 id="statuses">常见状态</H2>
        <DocTable
          head={['状态', '已验证的本地语义', '建议']}
          rows={[
            [<code key="400">400</code>, '请求 JSON、model 或必填字段无效。', '修正请求后再发送。'],
            [<code key="401">401</code>, 'API Key 未通过有效性检查。', '检查服务端环境变量与控制台 Key 状态。'],
            [<code key="403">403</code>, 'Key 的模型/端点限制或分组授权拒绝调用。', '核对 Key 与分组授权。'],
            [<code key="502">502</code>, '上游请求失败并由网关转换为上游错误。', '采用有上限的退避重试，并记录请求上下文。'],
            [<code key="503">503</code>, '当前没有满足条件的可调度账号。', '稍后重试或联系运营人员检查供应账号。'],
          ]}
        />
      </Section>

      <Section>
        <H2 id="handling">处理建议</H2>
        <Callout tone="info">
          <strong>先看 HTTP 状态，再解析正文。</strong>认证错误与 Relay 错误使用不同信封，
          上游透传正文也可能不同。客户端应容忍缺少 <code>error.code</code> 的响应。
        </Callout>
        <ul>
          <li>对 400、401、403 先修正请求或授权，不要原样循环重试。</li>
          <li>对网络错误、502、503 使用指数退避并设置最大重试次数。</li>
          <li>日志中保留状态码、脱敏后的错误正文和本地请求标识，不要记录 API Key。</li>
        </ul>
      </Section>
    </DocsShell>
  );
}
