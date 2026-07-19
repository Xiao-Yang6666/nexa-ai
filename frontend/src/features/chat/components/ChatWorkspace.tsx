'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  isAdminRole,
  roleLabel,
  useLogout,
  useSelf,
} from '@/features/account/model/account.model';
import { quotaToUsd } from '@/features/billing/model/billing.model';
import { ChatStreamError, streamChatCompletion } from '../api/chat.api';
import {
  createChatId,
  loadChatStore,
  saveChatStore,
  titleFromPrompt,
  useChatModels,
  type ChatConversation,
  type ChatMessage,
} from '../model/chat.model';
import styles from './ChatWorkspace.module.css';

const SUGGESTIONS = [
  '把这段需求拆成一份可执行的开发计划',
  '帮我审查一段代码并指出潜在问题',
  '用简单的语言解释一个复杂概念',
  '为一个新产品整理核心功能清单',
] as const;

type IconName =
  | 'menu'
  | 'plus'
  | 'edit'
  | 'trash'
  | 'send'
  | 'stop'
  | 'copy'
  | 'retry'
  | 'chevron'
  | 'logout'
  | 'settings';

const ICON_PATHS: Record<IconName, React.ReactNode> = {
  menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  edit: <><path d="m4 20 4.3-1 10-10a2 2 0 0 0-3-3l-10 10L4 20Z" /><path d="m13.5 7.5 3 3" /></>,
  trash: <><path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5" /></>,
  send: <><path d="m4 4 17 8-17 8 3-8-3-8Z" /><path d="M7 12h14" /></>,
  stop: <rect x="7" y="7" width="10" height="10" rx="1" />,
  copy: <><rect x="8" y="8" width="11" height="11" rx="2" /><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" /></>,
  retry: <><path d="M20 7v5h-5" /><path d="M19 12a7 7 0 1 0-2 5" /></>,
  chevron: <path d="m9 6 6 6-6 6" />,
  logout: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5M21 12H9" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" /></>,
};

function Icon({ name }: { name: IconName }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICON_PATHS[name]}
    </svg>
  );
}

function sortConversations(items: ChatConversation[]): ChatConversation[] {
  return [...items].sort((a, b) => b.updatedAt - a.updatedAt);
}

function conversationTime(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString('zh-CN', { month: '2-digit', day: '2-digit' });
}

function displayError(error: unknown): string {
  if (!(error instanceof ChatStreamError)) return '生成失败，请稍后重试';
  switch (error.kind) {
    case 'auth':
      return '登录状态已失效，请重新登录后继续';
    case 'balance':
      return '账户余额不足，请先在账单页确认余额；如需补充额度，请联系管理员';
    case 'model':
      return `当前模型不可用：${error.message}`;
    case 'upstream':
      return `模型服务暂时不可用：${error.message}`;
    case 'network':
      return error.message;
    case 'malformed':
      return '模型返回的数据格式异常，请重新生成';
    case 'request':
      return error.message;
  }
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

export function ChatWorkspace() {
  const router = useRouter();
  const self = useSelf();
  const logout = useLogout();
  const modelGroup = useChatModels();
  const models = useMemo(() => modelGroup.data ?? [], [modelGroup.data]);

  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [selectedModel, setSelectedModel] = useState('');
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [railOpen, setRailOpen] = useState(true);
  const [accountOpen, setAccountOpen] = useState(false);
  const [storageReady, setStorageReady] = useState(false);
  const [storageUserId, setStorageUserId] = useState<number | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLElement>(null);

  useEffect(() => {
    railRef.current?.toggleAttribute('inert', !railOpen);
  }, [railOpen]);

  useEffect(() => {
    const userId = self.data?.id;
    if (!userId) {
      setStorageReady(false);
      setStorageUserId(null);
      return;
    }

    setStorageReady(false);
    const store = loadChatStore(userId);
    setConversations(store.conversations);
    setActiveConversationId(store.activeConversationId);
    setSelectedModel(store.selectedModel);
    const active = store.conversations.find((item) => item.id === store.activeConversationId);
    setMessages(active?.messages ?? []);
    setStorageUserId(userId);
    setStorageReady(true);

    if (window.matchMedia('(max-width: 820px)').matches) setRailOpen(false);
  }, [self.data?.id]);

  useEffect(() => {
    const userId = self.data?.id;
    if (!storageReady || !userId || storageUserId !== userId) return;
    const timer = window.setTimeout(() => {
      saveChatStore(userId, {
        version: 1,
        conversations,
        activeConversationId,
        selectedModel,
      });
    }, streaming ? 180 : 0);
    return () => window.clearTimeout(timer);
  }, [
    activeConversationId,
    conversations,
    selectedModel,
    self.data?.id,
    storageReady,
    storageUserId,
    streaming,
  ]);

  useEffect(() => {
    if (models.length === 0) {
      if (!modelGroup.isPending) setSelectedModel('');
      return;
    }
    setSelectedModel((current) => models.includes(current) ? current : models[0]);
  }, [modelGroup.isPending, models]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    viewport.scrollTo({
      top: viewport.scrollHeight,
      behavior: streaming ? 'auto' : 'smooth',
    });
  }, [messages, streaming]);

  useEffect(() => {
    if (!accountOpen) return;
    const close = (event: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [accountOpen]);

  useEffect(() => {
    const close = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setAccountOpen(false);
      if (window.matchMedia('(max-width: 820px)').matches) setRailOpen(false);
    };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, []);

  useEffect(() => {
    if (!railOpen || !window.matchMedia('(max-width: 820px)').matches) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [railOpen]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const updateConversationMessages = useCallback((
    conversationId: string,
    nextMessages: ChatMessage[],
    model: string,
  ) => {
    const updatedAt = Date.now();
    setConversations((current) => sortConversations(current.map((item) =>
      item.id === conversationId
        ? { ...item, messages: nextMessages, model, updatedAt }
        : item,
    )));
  }, []);

  const startCompletion = useCallback(async (
    history: ChatMessage[],
    conversationId: string,
    model: string,
  ) => {
    const assistantId = createChatId('message');
    const assistant: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      createdAt: Date.now(),
    };
    const initial = [...history, assistant];
    setMessages(initial);
    updateConversationMessages(conversationId, initial, model);
    setError('');
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;
    let received = '';

    try {
      await streamChatCompletion(
        {
          model,
          messages: history.map(({ role, content }) => ({ role, content })),
        },
        {
          onDelta: (delta) => {
            received += delta;
            const next = [...history, { ...assistant, content: received }];
            setMessages(next);
            updateConversationMessages(conversationId, next, model);
          },
        },
        controller.signal,
      );
    } catch (streamError) {
      if (isAbortError(streamError)) {
        if (!received) {
          setMessages(history);
          updateConversationMessages(conversationId, history, model);
        }
      } else {
        if (!received) {
          setMessages(history);
          updateConversationMessages(conversationId, history, model);
        }
        setError(displayError(streamError));
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setStreaming(false);
    }
  }, [updateConversationMessages]);

  const sendPrompt = useCallback(async (rawPrompt: string) => {
    const prompt = rawPrompt.trim();
    if (!prompt || streaming) return;
    if (!selectedModel) {
      setError('当前模型方案没有可用模型，请联系管理员或切换模型方案');
      return;
    }

    const userMessage: ChatMessage = {
      id: createChatId('message'),
      role: 'user',
      content: prompt,
      createdAt: Date.now(),
    };
    const history = [...messages, userMessage];
    let conversationId = activeConversationId;

    if (!conversationId) {
      const now = Date.now();
      conversationId = createChatId('conversation');
      const conversation: ChatConversation = {
        id: conversationId,
        title: titleFromPrompt(prompt),
        model: selectedModel,
        messages: history,
        createdAt: now,
        updatedAt: now,
      };
      setConversations((current) => sortConversations([conversation, ...current]));
      setActiveConversationId(conversationId);
    } else {
      updateConversationMessages(conversationId, history, selectedModel);
    }

    setMessages(history);
    setInput('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
    if (window.matchMedia('(max-width: 820px)').matches) setRailOpen(false);
    await startCompletion(history, conversationId, selectedModel);
  }, [activeConversationId, messages, selectedModel, startCompletion, streaming, updateConversationMessages]);

  const retryLastTurn = useCallback(async () => {
    if (streaming || !activeConversationId || !selectedModel) return;
    const last = messages[messages.length - 1];
    const history = last?.role === 'assistant' ? messages.slice(0, -1) : messages;
    if (!history.some((message) => message.role === 'user')) return;
    setMessages(history);
    updateConversationMessages(activeConversationId, history, selectedModel);
    await startCompletion(history, activeConversationId, selectedModel);
  }, [activeConversationId, messages, selectedModel, startCompletion, streaming, updateConversationMessages]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void sendPrompt(input);
  }

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    void sendPrompt(input);
  }

  function handleInput(value: string) {
    setInput(value);
    const target = textareaRef.current;
    if (!target) return;
    target.style.height = 'auto';
    target.style.height = `${Math.min(target.scrollHeight, 180)}px`;
  }

  function newConversation() {
    if (streaming) return;
    setActiveConversationId(null);
    setMessages([]);
    setError('');
    setRenamingId(null);
    textareaRef.current?.focus();
    if (window.matchMedia('(max-width: 820px)').matches) setRailOpen(false);
  }

  function openConversation(conversation: ChatConversation) {
    if (streaming) return;
    setActiveConversationId(conversation.id);
    setMessages(conversation.messages);
    setSelectedModel(models.includes(conversation.model) ? conversation.model : models[0] ?? '');
    setError('');
    if (window.matchMedia('(max-width: 820px)').matches) setRailOpen(false);
  }

  function beginRename(conversation: ChatConversation) {
    setRenamingId(conversation.id);
    setRenameValue(conversation.title);
  }

  function commitRename(conversationId: string) {
    const title = renameValue.replace(/\s+/g, ' ').trim();
    if (title) {
      setConversations((current) => current.map((item) =>
        item.id === conversationId ? { ...item, title, updatedAt: Date.now() } : item,
      ));
    }
    setRenamingId(null);
  }

  function deleteConversation(conversation: ChatConversation) {
    if (streaming || !window.confirm(`删除“${conversation.title}”？`)) return;
    const next = conversations.filter((item) => item.id !== conversation.id);
    setConversations(next);
    if (activeConversationId === conversation.id) {
      setActiveConversationId(null);
      setMessages([]);
      setError('');
    }
  }

  async function copyMessage(message: ChatMessage) {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopiedId(message.id);
      window.setTimeout(() => setCopiedId((current) => current === message.id ? null : current), 1600);
    } catch {
      setError('复制失败，请手动选择文本');
    }
  }

  function handleLogout() {
    setAccountOpen(false);
    logout.mutate(undefined, { onSettled: () => router.replace('/login') });
  }

  function changeModel(model: string) {
    setSelectedModel(model);
    if (!activeConversationId) return;
    setConversations((current) => current.map((item) =>
      item.id === activeConversationId
        ? { ...item, model, updatedAt: Date.now() }
        : item,
    ));
  }

  const account = self.data;
  const displayName = account?.displayName || account?.username || '用户';
  const canAdmin = isAdminRole(account?.role ?? 0);
  const lastAssistantId = [...messages].reverse().find((message) => message.role === 'assistant')?.id;

  return (
    <div className={`${styles.workspace} ${railOpen ? styles.railOpen : styles.railClosed}`}>
      <aside
        ref={railRef}
        id="chat-history-rail"
        className={styles.rail}
        aria-label="对话列表"
        aria-hidden={!railOpen}
      >
        <div className={styles.railInner}>
          <div className={styles.railHead}>
            <Link className={styles.brand} href="/" aria-label="Nexa 首页">Nexa</Link>
            <button className={`${styles.iconButton} ${styles.railToggle}`} type="button" onClick={() => setRailOpen(false)} aria-label="收起对话列表" aria-controls="chat-history-rail" aria-expanded={railOpen} title="收起对话列表">
              <Icon name="menu" />
            </button>
          </div>

          <button className={styles.newButton} type="button" onClick={newConversation} disabled={streaming}>
            <Icon name="plus" /><span>新对话</span>
          </button>

          <div className={styles.historyLabel}>最近对话</div>
          <nav className={styles.history} aria-label="最近对话">
            {!storageReady ? <p className={styles.railState}>正在载入…</p> : null}
            {storageReady && conversations.length === 0 ? (
              <p className={styles.railState}>还没有对话</p>
            ) : null}
            {conversations.map((conversation) => {
              const active = conversation.id === activeConversationId;
              const renaming = renamingId === conversation.id;
              return (
                <div key={conversation.id} className={`${styles.historyItem} ${active ? styles.active : ''}`}>
                  {renaming ? (
                    <form className={styles.renameForm} onSubmit={(event) => { event.preventDefault(); commitRename(conversation.id); }}>
                      <label className={styles.srOnly} htmlFor={`rename-${conversation.id}`}>对话名称</label>
                      <input
                        id={`rename-${conversation.id}`}
                        value={renameValue}
                        onChange={(event) => setRenameValue(event.target.value)}
                        onBlur={() => commitRename(conversation.id)}
                        onKeyDown={(event) => {
                          if (event.key === 'Escape') setRenamingId(null);
                        }}
                        autoFocus
                      />
                    </form>
                  ) : (
                    <button className={styles.historyOpen} type="button" onClick={() => openConversation(conversation)} disabled={streaming}>
                      <span>{conversation.title}</span>
                      <small>{conversationTime(conversation.updatedAt)}</small>
                    </button>
                  )}
                  {!renaming ? (
                    <div className={styles.historyActions}>
                      <button type="button" onClick={() => beginRename(conversation)} aria-label={`重命名 ${conversation.title}`} title="重命名" disabled={streaming}><Icon name="edit" /></button>
                      <button type="button" onClick={() => deleteConversation(conversation)} aria-label={`删除 ${conversation.title}`} title="删除" disabled={streaming}><Icon name="trash" /></button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </nav>

          <div className={styles.railFoot}>
            <Link href="/dashboard">开发者控制台 <Icon name="chevron" /></Link>
            <Link href="/keys">API Key <Icon name="chevron" /></Link>
          </div>
        </div>
      </aside>

      <button className={styles.scrim} type="button" aria-label="关闭对话列表" onClick={() => setRailOpen(false)} />

      <section className={styles.chatPane}>
        <header className={styles.topbar}>
          <div className={styles.topbarStart}>
            <button className={styles.iconButton} type="button" onClick={() => setRailOpen((current) => !current)} aria-label={railOpen ? '收起对话列表' : '展开对话列表'} aria-controls="chat-history-rail" aria-expanded={railOpen} title={railOpen ? '收起对话列表' : '展开对话列表'}>
              <Icon name="menu" />
            </button>
            <Link className={styles.compactBrand} href="/">Nexa</Link>
          </div>

          <div className={styles.modelField}>
            <label className={styles.srOnly} htmlFor="chat-model">对话模型</label>
            <select
              id="chat-model"
              value={selectedModel}
              onChange={(event) => changeModel(event.target.value)}
              disabled={streaming || modelGroup.isPending || models.length === 0}
              aria-describedby={modelGroup.isError ? 'model-status' : undefined}
            >
              {modelGroup.isPending ? <option value="">正在加载模型…</option> : null}
              {!modelGroup.isPending && models.length === 0 ? <option value="">暂无可用模型</option> : null}
              {models.map((model) => <option key={model} value={model}>{model}</option>)}
            </select>
          </div>

          <nav className={styles.topnav} aria-label="产品导航">
            <Link href="/dashboard">控制台</Link>
            <Link href="/keys">API Key</Link>
            <Link href="/docs">文档</Link>
            {canAdmin ? <Link href="/admin">管理后台</Link> : null}
          </nav>

          <div className={styles.account} ref={accountRef}>
            <button className={styles.accountButton} type="button" aria-haspopup="menu" aria-expanded={accountOpen} onClick={() => setAccountOpen((current) => !current)}>
              <span>{displayName.charAt(0).toUpperCase()}</span>
              <b>{displayName}</b>
            </button>
            {accountOpen ? (
              <div className={styles.accountMenu} role="menu">
                <div className={styles.accountHead}>
                  <strong>{displayName}</strong>
                  <span>{account ? roleLabel(account.role) : ''} · {account?.group}</span>
                </div>
                <div className={styles.balanceRow}><span>账户余额</span><b>{quotaToUsd(account?.quota)}</b></div>
                <div className={styles.mobileLinks}>
                  <Link role="menuitem" href="/dashboard" onClick={() => setAccountOpen(false)}>开发者控制台</Link>
                  <Link role="menuitem" href="/keys" onClick={() => setAccountOpen(false)}>API Key</Link>
                  <Link role="menuitem" href="/docs" onClick={() => setAccountOpen(false)}>文档</Link>
                  {canAdmin ? <Link role="menuitem" href="/admin" onClick={() => setAccountOpen(false)}>管理后台</Link> : null}
                </div>
                <Link className={styles.accountItem} role="menuitem" href="/settings" onClick={() => setAccountOpen(false)}><Icon name="settings" />账号设置</Link>
                <button className={styles.accountItem} type="button" role="menuitem" onClick={handleLogout} disabled={logout.isPending}><Icon name="logout" />{logout.isPending ? '退出中…' : '退出登录'}</button>
              </div>
            ) : null}
          </div>
        </header>

        <div className={styles.viewport} ref={viewportRef}>
          <div className={styles.thread}>
            {messages.length === 0 ? (
              <section className={styles.emptyState}>
                <p className={styles.emptyEyebrow}>NEXA CHAT</p>
                <h1>今天想一起完成什么？</h1>
                <div className={styles.suggestions}>
                  {SUGGESTIONS.map((suggestion) => (
                    <button key={suggestion} type="button" onClick={() => void sendPrompt(suggestion)} disabled={streaming || !selectedModel}>
                      <span>{suggestion}</span><span aria-hidden="true">→</span>
                    </button>
                  ))}
                </div>
                {modelGroup.isError ? <p id="model-status" className={styles.emptyError}>模型列表加载失败，请刷新页面重试</p> : null}
                {!modelGroup.isPending && !modelGroup.isError && models.length === 0 ? (
            <p className={styles.emptyError}>当前账号模型方案没有可用模型</p>
                ) : null}
              </section>
            ) : (
              <div className={styles.messages}>
                {messages.map((message) => (
                  <article key={message.id} className={`${styles.message} ${message.role === 'user' ? styles.userMessage : styles.assistantMessage}`}>
                    <div className={styles.messageIdentity} aria-hidden="true">
                      {message.role === 'user' ? displayName.charAt(0).toUpperCase() : 'N'}
                    </div>
                    <div className={styles.messageMain}>
                      <div className={styles.messageRole}>{message.role === 'user' ? '你' : selectedModel || 'Nexa'}</div>
                      <div className={styles.messageContent}>
                        {message.content || (streaming ? <span className={styles.thinking}>正在思考<i /><i /><i /></span> : null)}
                        {streaming && message.id === messages[messages.length - 1]?.id && message.content ? <span className={styles.streamCaret} aria-hidden="true" /> : null}
                      </div>
                      {message.role === 'assistant' && message.content ? (
                        <div className={styles.messageTools}>
                          <button type="button" onClick={() => void copyMessage(message)} aria-label="复制回复" title="复制回复"><Icon name="copy" /><span>{copiedId === message.id ? '已复制' : '复制'}</span></button>
                          {message.id === lastAssistantId && !streaming ? (
                            <button type="button" onClick={() => void retryLastTurn()} aria-label="重新生成" title="重新生成"><Icon name="retry" /><span>重试</span></button>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className={styles.composerArea}>
          <div className={styles.composerInner}>
            {error ? (
              <div className={styles.errorBanner} role="alert" aria-live="assertive">
                <span>{error}</span>
                <button type="button" onClick={() => void retryLastTurn()} disabled={streaming || messages.length === 0}>重试</button>
              </div>
            ) : null}
            <form className={styles.composer} onSubmit={handleSubmit}>
              <label className={styles.srOnly} htmlFor="chat-input">发送消息</label>
              <textarea
                ref={textareaRef}
                id="chat-input"
                rows={1}
                value={input}
                onChange={(event) => handleInput(event.target.value)}
                onKeyDown={handleComposerKeyDown}
                placeholder={models.length === 0 && !modelGroup.isPending ? '当前没有可用模型' : '发送消息…'}
                disabled={streaming || models.length === 0}
              />
              {streaming ? (
                <button className={styles.stopButton} type="button" onClick={() => abortRef.current?.abort()} aria-label="停止生成" title="停止生成"><Icon name="stop" /></button>
              ) : (
                <button className={styles.sendButton} type="submit" disabled={!input.trim() || !selectedModel} aria-label="发送消息" title="发送消息"><Icon name="send" /></button>
              )}
            </form>
            <span className={styles.liveStatus} role="status" aria-live="polite">
              {streaming ? '正在生成回复' : error ? error : ''}
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
