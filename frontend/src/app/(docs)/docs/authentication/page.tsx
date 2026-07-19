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
  ParamTable,
  Section,
} from '@/features/docs';
import type { CodePane, TocItem } from '@/features/docs';
import { RELAY_BASE } from '@/features/docs/model/relay-base';

export const metadata: Metadata = {
  title: '认证说明 · Nexa·AI 文档',
  description: '使用 Bearer Token 或 Anthropic x-api-key 访问 Nexa·AI Relay 端点。',
};

const TOC: TocItem[] = [
  { id: 'keys', label: 'API Key', level: 2 },
  { id: 'header', label: '请求头', level: 2 },
  { id: 'authorization', label: '有效性与授权', level: 2 },
  { id: 'security', label: '安全建议', level: 2 },
];

const HEADER_PANES: CodePane[] = [
  {
    lang: 'curl',
    label: 'curl',
    code: `export NEXA_API_KEY="sk-..."

curl ${RELAY_BASE}/models \\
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
)`,
  },
  {
    lang: 'node',
    label: 'Node.js',
    code: `import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "${RELAY_BASE}",
  apiKey: process.env.NEXA_API_KEY,
});`,
  },
];

const UNAUTHORIZED_PANES: CodePane[] = [
  {
    lang: 'json',
    label: '401 响应',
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
      <Breadcrumb group="入门" page="认证说明" />
      <PageTitle>认证说明</PageTitle>
      <Lede>
        所有 <code>/v1</code> Relay 请求都需要 API Key。Chat Completions 可使用 Bearer Token；
        Claude Messages 也支持原生 <code>x-api-key</code> 请求头。不要使用控制台登录 JWT 代替。
      </Lede>

      <Section>
        <H2 id="keys">API Key</H2>
        <p>
          在控制台的 <InlineLink href="/dashboard">API Keys</InlineLink> 页面创建 Key。
          Key 形如 <code>sk-...</code>，应按应用和环境分别管理，并在不再使用时及时禁用或删除。
        </p>
      </Section>

      <Section>
        <H2 id="header">请求头</H2>
        <p>
          OpenAI 风格客户端在 <code>Authorization</code> 头中使用 <code>Bearer &lt;API_KEY&gt;</code>。
          Claude 原生客户端可改用 <code>x-api-key</code>，并携带 <code>anthropic-version</code>。
          两种方式都应从服务端环境变量读取 Key。
        </p>
        <CodeBlock panes={HEADER_PANES} />
        <p>Key 缺失、无效、禁用、过期或无剩余额度时，Relay 返回统一的 401 响应：</p>
        <CodeBlock panes={UNAUTHORIZED_PANES} />
      </Section>

      <Section>
        <H2 id="authorization">有效性与授权</H2>
        <p>一次 Relay 调用会经过以下与 Key 相关的检查：</p>
        <ParamTable rows={[
          { name: '状态', type: 'enabled', desc: 'Key 必须处于启用状态。' },
          { name: '到期时间', type: 'timestamp', desc: '设置了到期时间的 Key 必须尚未过期。' },
          { name: '剩余额度', type: 'quota', desc: 'Key 需要启用无限额度，或仍有可用额度。' },
          { name: '模型限制', type: 'model_limits', desc: '若配置了允许模型集合，请求模型必须在集合内。' },
          { name: '端点限制', type: 'endpoint_limits', desc: '若配置了允许端点集合，请求协议必须获准。' },
          { name: '所属分组', type: 'group', desc: '分组参与模型访问、账号路由和计费倍率选择。' },
        ]} />
        <Callout tone="info">
          <strong>模型目录与调用授权是两层检查。</strong>
          <InlineLink href="/docs/models">模型列表 API</InlineLink> 返回公开上架模型；实际调用还会检查当前 Key
          与分组的访问范围。
        </Callout>
      </Section>

      <Section>
        <H2 id="security">安全建议</H2>
        <Callout tone="warn">
          <strong>不要把 API Key 放入浏览器或移动端代码。</strong>
          应由受信任的服务端读取环境变量并发起 Relay 请求。
        </Callout>
        <ul>
          <li>不要把 Key 写入源码、日志、截图或版本库。</li>
          <li>按应用与环境拆分 Key，缩小单个 Key 泄露后的影响范围。</li>
          <li>发现异常调用时先禁用旧 Key，再更新服务端配置。</li>
        </ul>
      </Section>
    </DocsShell>
  );
}
