import type { Metadata } from 'next';
import { ChatWorkspace } from '@/features/chat';

export const metadata: Metadata = {
  title: 'Nexa Chat',
  description: '与当前账号分组中的可用模型直接对话。',
};

export default function Page() {
  return <ChatWorkspace />;
}
