import { supabase } from '@/lib/supabase';
import type { ChatStreamChunk, MatchResult } from '@/types/database';

function getFunctionUrl(slug: string): string {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!url) {
    throw new Error('Supabase environment variables are not configured.');
  }
  return `${url}/functions/v1/${slug}`;
}

async function getAuthHeaders(): Promise<HeadersInit> {
  const { data: { session } } = await supabase.auth.getSession();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${session?.access_token ?? ''}`,
    apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '',
  };
}

export async function processDocument(documentId: string, userId: string, fileName: string, fileType: string) {
  const headers = await getAuthHeaders();
  const resp = await fetch(getFunctionUrl('process-document'), {
    method: 'POST',
    headers,
    body: JSON.stringify({ documentId, userId, fileName, fileType }),
  });
  if (!resp.ok) {
    const body = await resp.json().catch(() => ({}));
    throw new Error(body?.error?.message ?? `Processing failed (${resp.status})`);
  }
  return resp.json();
}

export async function searchDocuments(query: string, userId: string, documentIds?: string[], topK?: number) {
  const headers = await getAuthHeaders();
  const resp = await fetch(getFunctionUrl('search'), {
    method: 'POST',
    headers,
    body: JSON.stringify({ query, userId, documentIds, topK }),
  });
  if (!resp.ok) {
    const body = await resp.json().catch(() => ({}));
    throw new Error(body?.error?.message ?? `Search failed (${resp.status})`);
  }
  const json = await resp.json();
  return json.data.results as MatchResult[];
}

export interface ChatStreamHandlers {
  onToken: (token: string) => void;
  onSources: (sources: ChatStreamChunk['sources']) => void;
  onDone: () => void;
  onError: (error: string) => void;
  signal?: AbortSignal;
}

export async function streamChat(
  params: {
    question: string;
    userId: string;
    conversationId: string;
    documentIds: string[];
    history?: { role: string; content: string }[];
  },
  handlers: ChatStreamHandlers
) {
  const headers = await getAuthHeaders();
  const resp = await fetch(getFunctionUrl('chat-stream'), {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
    signal: handlers.signal,
  });

  if (!resp.ok || !resp.body) {
    const body = await resp.json().catch(() => ({}));
    throw new Error(body?.error?.message ?? `Chat failed (${resp.status})`);
  }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data: ')) continue;
        try {
          const chunk = JSON.parse(trimmed.slice(6)) as ChatStreamChunk;
          if (chunk.type === 'token') handlers.onToken(chunk.content ?? '');
          else if (chunk.type === 'sources') handlers.onSources(chunk.sources);
          else if (chunk.type === 'done') handlers.onDone();
          else if (chunk.type === 'error') handlers.onError(chunk.error ?? 'Unknown error');
        } catch {
          /* ignore partial */
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}
