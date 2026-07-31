'use client';

import * as React from 'react';

interface TextViewerProps {
  content: string;
  highlightText?: string;
  fileType?: string;
}

export function TextViewer({ content, highlightText, fileType }: TextViewerProps) {
  const renderHighlighted = (text: string) => {
    if (!highlightText || !highlightText.trim()) return text;
    const escaped = highlightText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
    return parts.map((part, i) =>
      part.toLowerCase() === highlightText.toLowerCase() ? (
        <mark key={i} className="rounded bg-yellow-300/50 px-0.5">{part}</mark>
      ) : (
        <React.Fragment key={i}>{part}</React.Fragment>
      )
    );
  };

  if (fileType === 'md') {
    return (
      <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap break-words">
        {renderHighlighted(content)}
      </div>
    );
  }

  if (fileType === 'csv') {
    const lines = content.split(/\r?\n/).filter(Boolean);
    return (
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <tbody>
            {lines.map((line, i) => (
              <tr key={i} className={i === 0 ? 'border-b font-medium' : 'border-b'}>
                {line.split(',').map((cell, j) => (
                  <td key={j} className="px-3 py-2">{renderHighlighted(cell)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <pre className="whitespace-pre-wrap break-words text-sm leading-relaxed">
      {renderHighlighted(content)}
    </pre>
  );
}
