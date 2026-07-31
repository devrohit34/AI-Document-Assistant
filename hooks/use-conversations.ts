'use client';

import * as React from 'react';
import { supabase } from '@/lib/supabase';
import type { Conversation, Message, MessageSource } from '@/types/database';
import { useToast } from '@/hooks/use-toast';

export function useConversations() {
  const [conversations, setConversations] = React.useState<Conversation[]>([]);
  const [loading, setLoading] = React.useState(true);
  const { toast } = useToast();

  const load = React.useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return;
    }
    const { data, error } = await supabase
      .from('conversations')
      .select('*')
      .order('updated_at', { ascending: false });
    if (error) {
      toast({ title: 'Error loading conversations', description: error.message, variant: 'destructive' });
    } else {
      setConversations(data as Conversation[]);
    }
    setLoading(false);
  }, [toast]);

  React.useEffect(() => {
    load();
  }, [load]);

  const createConversation = React.useCallback(
    async (title = 'New Conversation'): Promise<Conversation | null> => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;
      const { data, error } = await supabase
        .from('conversations')
        .insert({ user_id: user.id, title })
        .select()
        .single();
      if (error) {
        toast({ title: 'Failed to create conversation', description: error.message, variant: 'destructive' });
        return null;
      }
      const conv = data as Conversation;
      setConversations((prev) => [conv, ...prev]);
      return conv;
    },
    [toast]
  );

  const deleteConversation = React.useCallback(
    async (id: string) => {
      const { error } = await supabase.from('conversations').delete().eq('id', id);
      if (error) {
        toast({ title: 'Delete failed', description: error.message, variant: 'destructive' });
        return;
      }
      setConversations((prev) => prev.filter((c) => c.id !== id));
      toast({ title: 'Conversation deleted' });
    },
    [toast]
  );

  const renameConversation = React.useCallback(
    async (id: string, title: string) => {
      const { error } = await supabase.from('conversations').update({ title }).eq('id', id);
      if (error) {
        toast({ title: 'Rename failed', description: error.message, variant: 'destructive' });
        return false;
      }
      setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, title } : c)));
      return true;
    },
    [toast]
  );

  const loadMessages = React.useCallback(async (conversationId: string): Promise<Message[]> => {
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true });
    if (error) {
      toast({ title: 'Error loading messages', description: error.message, variant: 'destructive' });
      return [];
    }
    const messages = data as Message[];
    if (messages.length > 0) {
      const { data: sources } = await supabase
        .from('message_sources')
        .select('*')
        .in('message_id', messages.map((m) => m.id));
      const sourcesByMsg = (sources ?? []).reduce<Record<string, MessageSource[]>>((acc, s) => {
        const src = s as MessageSource;
        (acc[src.message_id] ??= []).push(src);
        return acc;
      }, {});
      return messages.map((m) => ({ ...m, sources: sourcesByMsg[m.id] ?? [] }));
    }
    return messages;
  }, [toast]);

  return {
    conversations,
    loading,
    createConversation,
    deleteConversation,
    renameConversation,
    loadMessages,
    reload: load,
  };
}
