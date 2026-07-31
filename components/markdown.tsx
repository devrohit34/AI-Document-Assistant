'use client';

import * as React from 'react';
import { Check, Copy } from 'lucide-react';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

interface MarkdownProps {
  content: string;
  className?: string;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function renderInline(text: string): string {
  let out = escapeHtml(text);
  out = out.replace(/`([^`]+)`/g, '<code class="rounded bg-muted px-1.5 py-0.5 text-[0.85em] font-mono">$1</code>');
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-primary underline">$1</a>');
  out = out.replace(/\[(\d+)\]/g, '<sup class="font-medium text-primary">[$1]</sup>');
  return out;
}

function renderMarkdown(md: string): string {
  const lines = md.split('\n');
  const html: string[] = [];
  let inCode = false;
  let codeLang = '';
  let codeLines: string[] = [];
  let listType: 'ul' | 'ol' | null = null;

  const closeList = () => {
    if (listType) {
      html.push(`</${listType}>`);
      listType = null;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (line.trim().startsWith('```')) {
      if (inCode) {
        html.push(`<pre class="overflow-x-auto rounded-lg bg-muted p-3 text-sm"><code class="font-mono">${escapeHtml(codeLines.join('\n'))}</code></pre>`);
        inCode = false;
        codeLines = [];
        codeLang = '';
      } else {
        closeList();
        inCode = true;
        codeLang = line.trim().slice(3);
      }
      continue;
    }
    if (inCode) {
      codeLines.push(line);
      continue;
    }

    if (/^\s*\|.*\|\s*$/.test(line) && lines[i + 1] && /^\s*\|[-:|\s]+\|\s*$/.test(lines[i + 1])) {
      closeList();
      const header = line.trim().slice(1, -1).split('|').map((c) => c.trim());
      html.push('<div class="overflow-x-auto my-2"><table class="w-full text-sm border-collapse"><thead><tr>');
      header.forEach((h) => html.push(`<th class="border px-3 py-1.5 text-left font-medium bg-muted/50">${renderInline(h)}</th>`));
      html.push('</tr></thead><tbody>');
      i += 2;
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) {
        const cells = lines[i].trim().slice(1, -1).split('|').map((c) => c.trim());
        html.push('<tr>');
        cells.forEach((c) => html.push(`<td class="border px-3 py-1.5">${renderInline(c)}</td>`));
        html.push('</tr>');
        i++;
      }
      i--;
      html.push('</tbody></table></div>');
      continue;
    }

    if (/^\s*[-*]\s+/.test(line)) {
      if (listType !== 'ul') { closeList(); html.push('<ul class="list-disc space-y-1 pl-6 my-2">'); listType = 'ul'; }
      html.push(`<li>${renderInline(line.replace(/^\s*[-*]\s+/, ''))}</li>`);
      continue;
    }
    if (/^\s*\d+\.\s+/.test(line)) {
      if (listType !== 'ol') { closeList(); html.push('<ol class="list-decimal space-y-1 pl-6 my-2">'); listType = 'ol'; }
      html.push(`<li>${renderInline(line.replace(/^\s*\d+\.\s+/, ''))}</li>`);
      continue;
    }

    closeList();

    if (/^#{1,6}\s/.test(line)) {
      const level = line.match(/^#+/)![0].length;
      const text = renderInline(line.replace(/^#+\s/, ''));
      const sizes = ['text-xl', 'text-lg', 'text-base', 'text-base', 'text-sm', 'text-sm'];
      html.push(`<h${level} class="${sizes[level - 1]} font-semibold mt-3 mb-1">${text}</h${level}>`);
      continue;
    }

    if (line.trim() === '') {
      html.push('');
      continue;
    }

    html.push(`<p class="my-1.5 leading-relaxed">${renderInline(line)}</p>`);
  }

  if (inCode) {
    html.push(`<pre class="overflow-x-auto rounded-lg bg-muted p-3 text-sm"><code class="font-mono">${escapeHtml(codeLines.join('\n'))}</code></pre>`);
  }
  closeList();
  return html.join('\n');
}

export function Markdown({ content, className }: MarkdownProps) {
  const [copied, setCopied] = React.useState(false);
  const html = React.useMemo(() => renderMarkdown(content), [content]);

  const copy = async () => {
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="group relative">
      <div
        className={cn('prose prose-sm dark:prose-invert max-w-none', className)}
        dangerouslySetInnerHTML={{ __html: html }}
      />
      <Button
        variant="ghost"
        size="icon"
        className="absolute -right-2 -top-2 h-7 w-7 opacity-0 transition-opacity group-hover:opacity-100"
        onClick={copy}
        aria-label="Copy"
      >
        {copied ? <Check className="h-3.5 w-3.5 text-green-500" /> : <Copy className="h-3.5 w-3.5" />}
      </Button>
    </div>
  );
}
