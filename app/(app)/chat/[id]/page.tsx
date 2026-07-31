'use client';

import { ChatView } from '@/components/chat-view';

export default function ConversationPage({ params }: { params: { id: string } }) {
  return <ChatView conversationId={params.id} />;
}
