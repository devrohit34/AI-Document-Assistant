'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, Download, MessageSquare, Loader2, FileText } from 'lucide-react';

import { supabase } from '@/lib/supabase';
import { useDocuments } from '@/hooks/use-documents';
import { PdfViewer } from '@/components/pdf-viewer';
import { TextViewer } from '@/components/text-viewer';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { formatFileSize, type DocumentChunk } from '@/types/database';

export default function DocumentViewerPage({ params }: { params: { id: string } }) {
  const searchParams = useSearchParams();
  const highlight = searchParams.get('highlight') ?? undefined;
  const chunkId = searchParams.get('chunk') ?? undefined;
  const { documents, getDownloadUrl } = useDocuments();
  const [doc, setDoc] = React.useState(documents.find((d) => d.id === params.id));
  const [url, setUrl] = React.useState<string | null>(null);
  const [textContent, setTextContent] = React.useState<string | null>(null);
  const [chunks, setChunks] = React.useState<DocumentChunk[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    (async () => {
      const found = documents.find((d) => d.id === params.id);
      setDoc(found);
      if (found) {
        const signedUrl = await getDownloadUrl(found);
        setUrl(signedUrl);
        const { data: chunkData } = await supabase
          .from('document_chunks')
          .select('id, content, page_number, chunk_index, section_title')
          .eq('document_id', params.id)
          .order('chunk_index', { ascending: true });
        setChunks((chunkData ?? []) as DocumentChunk[]);

        if (['txt', 'md', 'csv'].includes(found.file_type)) {
          const targetChunk = chunkId ? (chunkData ?? []).find((c) => c.id === chunkId) : null;
          setTextContent(targetChunk?.content ?? (chunkData ?? []).map((c) => c.content).join('\n\n'));
        }
        setLoading(false);
      } else {
        const { data } = await supabase.from('documents').select('*').eq('id', params.id).maybeSingle();
        if (data) {
          setDoc(data as typeof doc);
          const signedUrl = await getDownloadUrl(data as any);
          setUrl(signedUrl);
        }
        setLoading(false);
      }
    })();
  }, [params.id, documents, getDownloadUrl, chunkId]);

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading document...
      </div>
    );
  }

  if (!doc) {
    return (
      <div className="mx-auto max-w-2xl p-8 text-center">
        <FileText className="mx-auto h-12 w-12 text-muted-foreground/50" />
        <h2 className="mt-4 text-xl font-semibold">Document not found</h2>
        <Button asChild className="mt-4">
          <Link href="/documents"><ArrowLeft className="mr-2 h-4 w-4" /> Back to documents</Link>
        </Button>
      </div>
    );
  }

  const isPdf = doc.file_type === 'pdf';
  const isText = ['txt', 'md', 'csv'].includes(doc.file_type);

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 md:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/documents"><ArrowLeft className="h-4 w-4" /></Link>
          </Button>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold md:text-2xl">{doc.original_filename}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <Badge variant="secondary" className="uppercase">{doc.file_type}</Badge>
              <span>{formatFileSize(doc.file_size)}</span>
              {doc.page_count && <span>{doc.page_count} pages</span>}
              <span>{doc.chunk_count} chunks</span>
              <Badge variant={doc.status === 'indexed' ? 'default' : 'secondary'}>{doc.status}</Badge>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => url && window.open(url, '_blank')}>
            <Download className="mr-2 h-4 w-4" /> Download
          </Button>
          <Button size="sm" asChild>
            <Link href={`/chat?doc=${doc.id}`}><MessageSquare className="mr-2 h-4 w-4" /> Chat</Link>
          </Button>
        </div>
      </div>

      {highlight && (
        <Card className="border-yellow-300/50 bg-yellow-300/10 p-3 text-sm">
          Highlighting passages matching: <span className="font-medium">&quot;{highlight}&quot;</span>
        </Card>
      )}

      <Card className="overflow-hidden p-4 md:p-6">
        {isPdf && url && <PdfViewer url={url} highlightText={highlight} />}
        {isText && textContent !== null && <TextViewer content={textContent} highlightText={highlight} fileType={doc.file_type} />}
        {!isPdf && !isText && (
          <div className="py-16 text-center text-muted-foreground">
            Preview not available for this file type. Use download to view.
          </div>
        )}
      </Card>

      {chunks.length > 0 && (
        <Card className="p-4">
          <h3 className="mb-3 text-sm font-semibold">Indexed chunks ({chunks.length})</h3>
          <div className="max-h-96 space-y-2 overflow-y-auto">
            {chunks.map((chunk) => (
              <div
                key={chunk.id}
                className={`rounded-lg border p-3 text-sm transition-colors ${
                  chunkId === chunk.id ? 'border-yellow-300 bg-yellow-300/10' : 'hover:bg-muted/30'
                }`}
              >
                <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
                  <span>Chunk {chunk.chunk_index}</span>
                  {chunk.page_number && <span>Page {chunk.page_number}</span>}
                </div>
                <p className="line-clamp-3">{chunk.content}</p>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
