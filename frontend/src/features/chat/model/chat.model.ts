'use client';

import { useQuery } from '@tanstack/react-query';
import { getChatModelGroups } from '../api/chat.api';

export type ChatRole = 'user' | 'assistant';

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: number;
}

export interface ChatConversation {
  id: string;
  title: string;
  model: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}

export interface ChatStoreV1 {
  version: 1;
  conversations: ChatConversation[];
  activeConversationId: string | null;
  selectedModel: string;
}

export const CHAT_STORAGE_KEY_PREFIX = 'nexa.chat.workspace.v1.user';

const EMPTY_STORE: ChatStoreV1 = {
  version: 1,
  conversations: [],
  activeConversationId: null,
  selectedModel: '',
};

export function createChatId(prefix: 'conversation' | 'message'): string {
  const uuid = globalThis.crypto?.randomUUID?.();
  if (uuid) return `${prefix}-${uuid}`;
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function titleFromPrompt(prompt: string): string {
  const compact = prompt.replace(/\s+/g, ' ').trim();
  if (!compact) return '新对话';
  return compact.length > 22 ? `${compact.slice(0, 22)}…` : compact;
}

function isChatMessage(value: unknown): value is ChatMessage {
  if (typeof value !== 'object' || value === null) return false;
  const message = value as Partial<ChatMessage>;
  return (
    typeof message.id === 'string' &&
    (message.role === 'user' || message.role === 'assistant') &&
    typeof message.content === 'string' &&
    typeof message.createdAt === 'number'
  );
}

function sanitizeConversation(value: unknown): ChatConversation | null {
  if (typeof value !== 'object' || value === null) return null;
  const item = value as Partial<ChatConversation>;
  if (
    typeof item.id !== 'string' ||
    typeof item.title !== 'string' ||
    typeof item.model !== 'string' ||
    !Array.isArray(item.messages) ||
    typeof item.createdAt !== 'number' ||
    typeof item.updatedAt !== 'number'
  ) return null;
  const messages = item.messages.filter(isChatMessage);
  if (messages.length === 0) return null;
  return { ...item, messages } as ChatConversation;
}

function chatStorageKey(userId: number): string {
  return `${CHAT_STORAGE_KEY_PREFIX}.${userId}`;
}

export function loadChatStore(userId: number): ChatStoreV1 {
  if (typeof window === 'undefined') return EMPTY_STORE;
  try {
    const raw = window.localStorage.getItem(chatStorageKey(userId));
    if (!raw) return EMPTY_STORE;
    const parsed = JSON.parse(raw) as Partial<ChatStoreV1>;
    if (parsed.version !== 1 || !Array.isArray(parsed.conversations)) return EMPTY_STORE;
    const conversations = parsed.conversations
      .map(sanitizeConversation)
      .filter((item): item is ChatConversation => item !== null)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 100);
    const activeConversationId = conversations.some((item) => item.id === parsed.activeConversationId)
      ? parsed.activeConversationId ?? null
      : null;
    return {
      version: 1,
      conversations,
      activeConversationId,
      selectedModel: typeof parsed.selectedModel === 'string' ? parsed.selectedModel : '',
    };
  } catch {
    return EMPTY_STORE;
  }
}

export function saveChatStore(userId: number, store: ChatStoreV1): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(chatStorageKey(userId), JSON.stringify(store));
  } catch {
    // A full or blocked storage area should not prevent chatting.
  }
}

export function useChatModels() {
  return useQuery({
    queryKey: ['chat', 'accessible-models'],
    queryFn: getChatModelGroups,
    select: (groups) => Array.from(new Set(
      groups.flatMap((group) => group.models ?? []).filter((model): model is string => Boolean(model)),
    )),
    staleTime: 5 * 60 * 1000,
  });
}
