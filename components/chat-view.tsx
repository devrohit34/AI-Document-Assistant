'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Send,
  Square,
  Plus,
  MessageSquare,
  Trash2,
  Loader2,
  RefreshCw,
  ThumbsUp,
  ThumbsDown,
  Paperclip,
  FileText,
  X,
} from 'lucide-react';

import { cn } from '@/lib/utils';
import { streamChat } from '@/lib/api';
import { useAuth } from '@/components/auth-provider';
import { useConversations } from '@/hooks/use-conversations';
import { useDocuments } from '@/hooks/use-documents';
import { Markdown } from '@/components/markdown';
import { SourceCitations } from '@/components/source-citations';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import type { Message, MessageSource } from '@/types/database';

interface ChatMessage extends Message {
  streaming?: boolean;
  localSources?: MessageSource[];
}

interface ChatViewProps {
  conversationId?: string;
  presetDocId?: string;
}

export function ChatView({ conversationId, presetDocId }: ChatViewProps) {
  const { user } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const { conversations, createConversation, deleteConversation, loadMessages, loading: convsLoading } = useConversations();
  const { documents } = useDocuments();

  const [activeConvId, setActiveConvId] = React.useState<string | null>(conversationId ?? null);
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);
  const [input, setInput] = React.useState('');
  const [streaming, setStreaming] = React.useState(false);
  const [loadingMessages, setLoadingMessages] = React.useState(false);
  const [selectedDocs, setSelectedDocs] = React.useState<string[]>(presetDocId ? [presetDocId] : []);
  const [showDocPicker, setShowDocPicker] = React.useState(false);
  const abortRef = React.useRef<AbortController | null>(null);
  const scrollRef = React.useRef<HTMLDivElement>(null);

  const indexedDocs = documents.filter((d) => d.status === 'indexed');

  React.useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  React.useEffect(() => {
    if (!conversationId) {
      setActiveConvId(null);
      setMessages([]);
      return;
    }
    let cancelled = false;
    (async () => {
      setActiveConvId(conversationId);
      setLoadingMessages(true);
      const msgs = await loadMessages(conversationId);
      if (!cancelled) {
        setMessages(msgs);
        setLoadingMessages(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  const loadConv = React.useCallback(async (id: string) => {
    router.push(`/chat/${id}`);
  }, [router]);

  const handleNewChat = async () => {
    setMessages([]);
    setActiveConvId(null);
    router.push('/chat');
  };

  const toggleDoc = (id: string) => {
    setSelectedDocs((prev) => (prev.includes(id) ? prev.filter((d) => d !== id) : [...prev, id]));
  };

  const send = async (question?: string) => {
    const q = (question ?? input).trim();
    if (!q || streaming || !user) return;

    let convId = activeConvId;
    if (!convId) {
      const conv = await createConversation(q.slice(0, 50));
      if (!conv) return;
      convId = conv.id;
      setActiveConvId(conv.id);
      router.push(`/chat/${conv.id}`);
    }

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      conversation_id: convId,
      user_id: user.id,
      role: 'user',
      content: q,
      metadata: {},
      created_at: new Date().toISOString(),
    };
    const assistantId = crypto.randomUUID();
    const assistantMsg: ChatMessage = {
      id: assistantId,
      conversation_id: convId,
      user_id: user.id,
      role: 'assistant',
      content: '',
      metadata: {},
      created_at: new Date().toISOString(),
      streaming: true,
      localSources: [],
    };
    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setInput('');
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    const history = messages
      .filter((m) => !m.streaming && m.content)
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));

    try {
      await streamChat(
        { question: q, userId: user.id, conversationId: convId, documentIds: selectedDocs, history },
        {
          onToken: (token) => {
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, content: m.content + token } : m))
            );
          },
          onSources: (sources) => {
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, localSources: sources ?? [] } : m))
            );
          },
          onDone: () => {
            setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, streaming: false } : m)));
            setStreaming(false);
          },
          onError: (err) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? { ...m, content: m.content || `Error: ${err}`, streaming: false }
                  : m
              )
            );
            setStreaming(false);
            toast({ title: 'Chat error', description: err, variant: 'destructive' });
          },
          signal: controller.signal,
        }
      );
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        toast({ title: 'Connection failed', description: (err as Error).message, variant: 'destructive' });
      }
      setMessages((prev) => prev.map((m) => (m.id === assistantId ? { ...m, streaming: false } : m)));
      setStreaming(false);
    }
  };

  const stop = () => {
    abortRef.current?.abort();
    setStreaming(false);
    setMessages((prev) => prev.map((m) => (m.streaming ? { ...m, streaming: false } : m)));
  };

  const regenerate = async () => {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (!lastUser) return;
    setMessages((prev) => prev.filter((m) => m.id !== lastUser.id).slice(0, -1));
    await send(lastUser.content);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  return (
    <div className="flex h-[calc(100vh-4rem)]">
      {/* Conversation sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r bg-card md:flex">
        <div className="p-3">
          <Button onClick={handleNewChat} className="w-full">
            <Plus className="mr-2 h-4 w-4" /> New chat
          </Button>
        </div>
        <ScrollArea className="flex-1 px-2">
          <div className="space-y-1 pb-4">
            {convsLoading ? (
              <div className="p-4 text-center text-xs text-muted-foreground">Loading...</div>
            ) : conversations.length === 0 ? (
              <div className="p-4 text-center text-xs text-muted-foreground">No conversations yet</div>
            ) : (
              conversations.map((conv) => (
                <div
                  key={conv.id}
                  className={cn(
                    'group flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors',
                    activeConvId === conv.id ? 'bg-accent' : 'hover:bg-accent/50'
                  )}
                >
                  <button
                    onClick={() => loadConv(conv.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    <MessageSquare className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="truncate">{conv.title}</span>
                  </button>
                  <button
                    onClick={() => deleteConversation(conv.id)}
                    className="shrink-0 text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100"
                    aria-label="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </aside>

      {/* Main chat */}
      <div className="flex flex-1 flex-col">
        {/* Document selector bar */}
        <div className="border-b px-4 py-2">
          <div className="flex items-center gap-2 overflow-x-auto">
            <span className="shrink-0 text-xs font-medium text-muted-foreground">
              {selectedDocs.length === 0 ? 'All documents' : 'Chatting with:'}
            </span>
            {selectedDocs.map((id) => {
              const doc = documents.find((d) => d.id === id);
              if (!doc) return null;
              return (
                <Badge key={id} variant="secondary" className="shrink-0 gap-1">
                  <FileText className="h-3 w-3" />
                  <span className="max-w-32 truncate">{doc.original_filename}</span>
                  <button onClick={() => toggleDoc(id)} aria-label="Remove">
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              );
            })}
            <DropdownMenu open={showDocPicker} onOpenChange={setShowDocPicker}>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-7 shrink-0 text-xs">
                  <Plus className="mr-1 h-3 w-3" /> Add document
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-64">
                {indexedDocs.length === 0 ? (
                  <DropdownMenuItem disabled>No indexed documents</DropdownMenuItem>
                ) : (
                  indexedDocs.map((doc) => (
                    <DropdownMenuItem
                      key={doc.id}
                      onClick={() => toggleDoc(doc.id)}
                      className="gap-2"
                    >
                      <FileText className="h-4 w-4 shrink-0" />
                      <span className="truncate">{doc.original_filename}</span>
                      {selectedDocs.includes(doc.id) && <span className="ml-auto text-xs">✓</span>}
                    </DropdownMenuItem>
                  ))
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Messages */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-3xl space-y-6 p-4 md:p-6">
            {messages.length === 0 && !loadingMessages ? (
              <div className="flex h-full flex-col items-center justify-center py-20 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <MessageSquare className="h-7 w-7" />
                </div>
                <h2 className="mt-4 text-xl font-semibold">Start a conversation</h2>
                <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                  Ask a question about your documents. Select specific documents above to narrow the context.
                </p>
                {indexedDocs.length === 0 && (
                  <Button asChild className="mt-4" variant="outline">
                    <Link href="/documents">Upload a document first</Link>
                  </Button>
                )}
              </div>
            ) : loadingMessages ? (
              <div className="flex justify-center py-20">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              messages.map((msg) => (
                <div key={msg.id} className={cn('flex gap-3', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
                  {msg.role === 'assistant' && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                      <FileText className="h-4 w-4" />
                    </div>
                  )}
                  <div className={cn('max-w-[85%] space-y-2', msg.role === 'user' && 'order-first')}>
                    <div
                      className={cn(
                        'rounded-2xl px-4 py-3 text-sm',
                        msg.role === 'user'
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-card border'
                      )}
                    >
                      {msg.content ? (
                        <Markdown content={msg.content} />
                      ) : msg.streaming ? (
                        <span className="flex items-center gap-2 text-muted-foreground">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Thinking...
                        </span>
                      ) : null}
                      {msg.streaming && msg.content && (
                        <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-foreground/70 align-middle" />
                      )}
                    </div>
                    {msg.localSources && msg.localSources.length > 0 && (
                      <SourceCitations sources={msg.localSources} />
                    )}
                    {!msg.streaming && msg.role === 'assistant' && msg.content && (
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={regenerate} disabled={streaming}>
                          <RefreshCw className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => toast({ title: 'Thanks for the feedback' })}>
                          <ThumbsUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => toast({ title: 'Feedback noted' })}>
                          <ThumbsDown className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Input */}
        <div className="border-t bg-background p-4">
          <div className="mx-auto max-w-3xl">
            <div className="relative flex items-end gap-2 rounded-2xl border bg-card p-2 focus-within:ring-1 focus-within:ring-ring">
              <Button variant="ghost" size="icon" className="shrink-0" asChild>
                <Link href="/documents" aria-label="Attach file">
                  <Paperclip className="h-4 w-4" />
                </Link>
              </Button>
              <Textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Ask a question about your documents..."
                className="min-h-[24px] flex-1 resize-none border-0 bg-transparent p-1 focus-visible:ring-0"
                rows={1}
                disabled={streaming}
              />
              {streaming ? (
                <Button variant="destructive" size="icon" onClick={stop} className="shrink-0">
                  <Square className="h-4 w-4" />
                </Button>
              ) : (
                <Button size="icon" onClick={() => send()} disabled={!input.trim()} className="shrink-0">
                  <Send className="h-4 w-4" />
                </Button>
              )}
            </div>
            <p className="mt-2 text-center text-xs text-muted-foreground">
              Enter to send · Shift+Enter for new line · Answers are grounded in your documents
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
