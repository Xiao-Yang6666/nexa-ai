import { http, type UserModelGroupView } from '@/shared/api';

export type ChatRequestRole = 'user' | 'assistant' | 'system';

export interface ChatRequestMessage {
  role: ChatRequestRole;
  content: string;
}

export interface StreamChatRequest {
  model: string;
  messages: ChatRequestMessage[];
}

export interface StreamChatHandlers {
  onDelta: (content: string) => void;
  onDone?: () => void;
}

export type ChatStreamErrorKind =
  | 'auth'
  | 'balance'
  | 'model'
  | 'upstream'
  | 'network'
  | 'malformed'
  | 'request';

export class ChatStreamError extends Error {
  readonly kind: ChatStreamErrorKind;
  readonly status: number;

  constructor(message: string, kind: ChatStreamErrorKind, status = 0) {
    super(message);
    this.name = 'ChatStreamError';
    this.kind = kind;
    this.status = status;
  }
}

export function getChatModelGroups(): Promise<UserModelGroupView[]> {
  return http.get<UserModelGroupView[]>('/api/user/self/model_groups');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function textFromUnknown(value: unknown): string | null {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (!isRecord(value)) return null;
  if (typeof value.message === 'string' && value.message.trim()) return value.message.trim();
  if (isRecord(value.error)) {
    const nested = textFromUnknown(value.error);
    if (nested) return nested;
  }
  if (isRecord(value.data)) {
    const nested = textFromUnknown(value.data);
    if (nested) return nested;
  }
  return null;
}

function classifyError(status: number, message: string): ChatStreamErrorKind {
  const lower = message.toLowerCase();
  if (status === 401 || lower.includes('登录') || lower.includes('unauthorized')) return 'auth';
  if (
    status === 402 ||
    lower.includes('余额') ||
    lower.includes('额度') ||
    lower.includes('quota') ||
    lower.includes('balance')
  ) return 'balance';
  if (
    status === 404 ||
    lower.includes('模型') ||
    lower.includes('model')
  ) return 'model';
  if (status === 429 || status >= 500 || lower.includes('上游') || lower.includes('relay')) {
    return 'upstream';
  }
  return 'request';
}

async function responseError(response: Response): Promise<ChatStreamError> {
  let text = '';
  try {
    text = await response.text();
  } catch {
    // Fall through to the status-based message.
  }

  let message = '';
  if (text) {
    try {
      message = textFromUnknown(JSON.parse(text)) ?? '';
    } catch {
      message = text.trim();
    }
  }
  if (!message) message = `对话请求失败（${response.status}）`;
  return new ChatStreamError(message, classifyError(response.status, message), response.status);
}

function extractDelta(payload: unknown): string {
  if (!isRecord(payload) || !Array.isArray(payload.choices)) return '';
  const choice = payload.choices[0];
  if (!isRecord(choice)) return '';
  const container = isRecord(choice.delta)
    ? choice.delta
    : isRecord(choice.message)
      ? choice.message
      : null;
  if (!container) return '';

  const content = container.content;
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .map((part) => {
      if (typeof part === 'string') return part;
      if (!isRecord(part)) return '';
      return typeof part.text === 'string' ? part.text : '';
    })
    .join('');
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

export async function streamChatCompletion(
  request: StreamChatRequest,
  handlers: StreamChatHandlers,
  signal: AbortSignal,
): Promise<void> {
  let response: Response;
  try {
    response = await fetch('/pg/chat/completions', {
      method: 'POST',
      credentials: 'include',
      headers: {
        Accept: 'text/event-stream',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ...request, stream: true }),
      signal,
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ChatStreamError('无法连接到对话服务，请检查网络后重试', 'network');
  }

  if (!response.ok) throw await responseError(response);
  if (!response.body) {
    throw new ChatStreamError('服务未返回可读取的流式响应', 'malformed', response.status);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let receivedEvents = 0;
  let finished = false;

  const consumeEvent = (rawEvent: string) => {
    if (!rawEvent.trim()) return;
    const lines = rawEvent.split('\n');
    const dataLines: string[] = [];
    let eventName = 'message';
    for (const line of lines) {
      if (line.startsWith('event:')) eventName = line.slice(6).trim();
      if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart());
    }
    if (dataLines.length === 0) return;

    receivedEvents += 1;
    const data = dataLines.join('\n').trim();
    if (data === '[DONE]') {
      finished = true;
      handlers.onDone?.();
      return;
    }

    let payload: unknown;
    try {
      payload = JSON.parse(data);
    } catch {
      if (eventName === 'error') {
        throw new ChatStreamError(data || '上游模型返回错误', 'upstream', response.status);
      }
      throw new ChatStreamError('流式响应格式异常，请重试', 'malformed', response.status);
    }

    const eventMessage = textFromUnknown(payload);
    if (eventName === 'error' || (isRecord(payload) && 'error' in payload)) {
      const message = eventMessage ?? '上游模型返回错误';
      throw new ChatStreamError(message, classifyError(response.status, message), response.status);
    }

    const delta = extractDelta(payload);
    if (delta) handlers.onDelta(delta);
  };

  try {
    while (!finished) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer = `${buffer}${decoder.decode(value, { stream: true })}`.replace(/\r\n/g, '\n');
      let boundary = buffer.indexOf('\n\n');
      while (boundary >= 0) {
        const event = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        consumeEvent(event);
        if (finished) break;
        boundary = buffer.indexOf('\n\n');
      }
    }

    if (!finished) {
      buffer = `${buffer}${decoder.decode()}`.replace(/\r\n/g, '\n');
      if (buffer.trim()) consumeEvent(buffer);
    }
    if (receivedEvents === 0) {
      throw new ChatStreamError('服务返回了空的流式响应', 'malformed', response.status);
    }
  } catch (error) {
    if (isAbortError(error) || error instanceof ChatStreamError) throw error;
    throw new ChatStreamError('读取流式响应时网络中断，请重试', 'network', response.status);
  } finally {
    reader.releaseLock();
  }
}
