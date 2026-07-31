'use client';

import * as React from 'react';
import { supabase } from '@/lib/supabase';
import { processDocument } from '@/lib/api';
import type { DocumentRecord } from '@/types/database';
import { useToast } from '@/hooks/use-toast';

export function useDocuments() {
  const [documents, setDocuments] = React.useState<DocumentRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const { toast } = useToast();

  const load = React.useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return;
    }
    const { data, error } = await supabase
      .from('documents')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) {
      toast({ title: 'Error loading documents', description: error.message, variant: 'destructive' });
    } else {
      setDocuments(data as DocumentRecord[]);
    }
    setLoading(false);
  }, [toast]);

  React.useEffect(() => {
    load();
  }, [load]);

  const uploadFiles = React.useCallback(
    async (files: File[]) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast({ title: 'Authentication required', variant: 'destructive' });
        return [];
      }
      const uploaded: DocumentRecord[] = [];
      for (const file of files) {
        const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
        if (!['pdf', 'docx', 'txt', 'md', 'csv'].includes(ext)) {
          toast({ title: `Unsupported file type: ${ext}`, variant: 'destructive' });
          continue;
        }
        if (file.size > 20 * 1024 * 1024) {
          toast({ title: `${file.name} exceeds 20MB limit`, variant: 'destructive' });
          continue;
        }
        const safeName = `${crypto.randomUUID()}.${ext}`;
        const storagePath = `${user.id}/${safeName}`;
        const { error: upErr } = await supabase.storage
          .from('documents')
          .upload(storagePath, file, { upsert: false });
        if (upErr) {
          toast({ title: `Upload failed: ${file.name}`, description: upErr.message, variant: 'destructive' });
          continue;
        }
        const { data: doc, error: dbErr } = await supabase
          .from('documents')
          .insert({
            user_id: user.id,
            filename: safeName,
            original_filename: file.name,
            file_type: ext,
            file_size: file.size,
            storage_path: storagePath,
            status: 'uploading',
          })
          .select()
          .single();
        if (dbErr || !doc) {
          toast({ title: `Failed to record ${file.name}`, description: dbErr?.message, variant: 'destructive' });
          continue;
        }
        uploaded.push(doc as DocumentRecord);
        setDocuments((prev) => [doc as DocumentRecord, ...prev]);
      }
      await load();
      for (const doc of uploaded) {
        processDocument(doc.id, user.id, doc.filename, doc.file_type).catch((err) => {
          toast({ title: `Processing failed: ${doc.original_filename}`, description: err.message, variant: 'destructive' });
        });
      }
      return uploaded;
    },
    [toast, load]
  );

  const renameDocument = React.useCallback(
    async (id: string, newName: string) => {
      const { error } = await supabase.from('documents').update({ original_filename: newName }).eq('id', id);
      if (error) {
        toast({ title: 'Rename failed', description: error.message, variant: 'destructive' });
        return false;
      }
      setDocuments((prev) => prev.map((d) => (d.id === id ? { ...d, original_filename: newName } : d)));
      toast({ title: 'Document renamed' });
      return true;
    },
    [toast]
  );

  const deleteDocument = React.useCallback(
    async (id: string) => {
      const doc = documents.find((d) => d.id === id);
      if (!doc) return;
      const { error: dbErr } = await supabase.from('documents').delete().eq('id', id);
      if (dbErr) {
        toast({ title: 'Delete failed', description: dbErr.message, variant: 'destructive' });
        return;
      }
      if (doc.storage_path) {
        await supabase.storage.from('documents').remove([doc.storage_path]);
      }
      setDocuments((prev) => prev.filter((d) => d.id !== id));
      toast({ title: 'Document deleted' });
    },
    [documents, toast]
  );

  const reprocess = React.useCallback(
    async (doc: DocumentRecord) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setDocuments((prev) => prev.map((d) => (d.id === doc.id ? { ...d, status: 'processing' } : d)));
      try {
        await processDocument(doc.id, user.id, doc.filename, doc.file_type);
        toast({ title: 'Document reprocessed' });
        await load();
      } catch (err) {
        toast({ title: 'Reprocess failed', description: (err as Error).message, variant: 'destructive' });
        await load();
      }
    },
    [toast, load]
  );

  const getDownloadUrl = React.useCallback(async (doc: DocumentRecord): Promise<string | null> => {
    const { data } = await supabase.storage.from('documents').createSignedUrl(doc.storage_path, 3600);
    return data?.signedUrl ?? null;
  }, []);

  return { documents, loading, uploadFiles, renameDocument, deleteDocument, reprocess, getDownloadUrl, reload: load };
}
