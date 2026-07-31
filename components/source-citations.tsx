'use client';

import * as React from 'react';
import Link from 'next/link';
import { FileText, ExternalLink } from 'lucide-react';

import type { MessageSource } from '@/types/database';

interface SourceCitationsProps {
  sources: MessageSource[];
}

export function SourceCitations({ sources }: SourceCitationsProps) {
  const sorted = [...sources].sort((a, b) => (a.citation_index ?? 0) - (b.citation_index ?? 0));

  return (
    <div className="mt-3 space-y-2 border-t pt-3">
      <p className="text-xs font-semibold text-muted-foreground">Sources</p>
      <div className="space-y-1.5">
        {sorted.map((source, i) => {
          const idx = source.citation_index ?? i + 1;
          const docName = source.document?.original_filename ?? 'Document';
          const highlight = source.text_preview.slice(0, 80);
          const href = source.document_id
            ? `/documents/${source.document_id}?chunk=${source.chunk_id ?? ''}&highlight=${encodeURIComponent(highlight)}`
            : '#';
          return (
            <Link
              key={source.id ?? i}
              href={href}
              className="flex items-start gap-2 rounded-lg border p-2 text-xs transition-colors hover:bg-accent"
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-primary/10 text-[10px] font-semibold text-primary">
                {idx}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <FileText className="h-3 w-3 shrink-0 text-muted-foreground" />
                  <span className="truncate font-medium">{docName}</span>
                  <ExternalLink className="h-3 w-3 shrink-0 text-muted-foreground" />
                </div>
                {source.page_number && (
                  <span className="text-muted-foreground">Page {source.page_number}</span>
                )}
                {source.section_title && (
                  <span className="text-muted-foreground">Section: {source.section_title}</span>
                )}
                {source.text_preview && (
                  <p className="mt-1 line-clamp-2 text-muted-foreground">{source.text_preview}</p>
                )}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
