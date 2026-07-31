'use client';

import { useSearchParams } from 'next/navigation';

import { ChatView } from '@/components/chat-view';

export default function ChatPage() {
  const searchParams = useSearchParams();
  const presetDoc = searchParams.get('doc') ?? undefined;
  return <ChatView presetDocId={presetDoc} />;
}
