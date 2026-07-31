'use client';

import * as React from 'react';
import { UploadCloud, Loader2, X } from 'lucide-react';

import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

interface UploadItem {
  file: File;
  progress: number;
  status: 'uploading' | 'processing' | 'done' | 'error';
}

interface FileUploadProps {
  onUpload: (files: File[]) => Promise<unknown>;
  className?: string;
}

const ACCEPTED = '.pdf,.docx,.txt,.md,.csv';
const MAX_SIZE = 20 * 1024 * 1024;

export function FileUpload({ onUpload, className }: FileUploadProps) {
  const [dragging, setDragging] = React.useState(false);
  const [items, setItems] = React.useState<UploadItem[]>([]);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const validate = (file: File): boolean => {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!['pdf', 'docx', 'txt', 'md', 'csv'].includes(ext)) {
      toast({ title: `Unsupported type: .${ext}`, variant: 'destructive' });
      return false;
    }
    if (file.size > MAX_SIZE) {
      toast({ title: `${file.name} exceeds 20MB`, variant: 'destructive' });
      return false;
    }
    return true;
  };

  const handleFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter(validate);
    if (files.length === 0) return;
    const newItems = files.map((file) => ({ file, progress: 0, status: 'uploading' as const }));
    setItems((prev) => [...prev, ...newItems]);
    try {
      await onUpload(files);
      setItems((prev) =>
        prev.map((it) => (newItems.some((n) => n.file === it.file) ? { ...it, status: 'processing' as const, progress: 100 } : it))
      );
    } catch (err) {
      setItems((prev) =>
        prev.map((it) => (newItems.some((n) => n.file === it.file) ? { ...it, status: 'error' as const } : it))
      );
      toast({ title: 'Upload failed', description: (err as Error).message, variant: 'destructive' });
    }
  };

  return (
    <div className={cn('space-y-3', className)}>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        className={cn(
          'flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-colors',
          dragging ? 'border-primary bg-primary/5' : 'border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/30'
        )}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPTED}
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <UploadCloud className={cn('h-10 w-10 transition-colors', dragging ? 'text-primary' : 'text-muted-foreground')} />
        <p className="mt-3 text-sm font-medium">
          Drop files here or <span className="text-primary">browse</span>
        </p>
        <p className="mt-1 text-xs text-muted-foreground">PDF, DOCX, TXT, MD, CSV — up to 20MB each</p>
      </div>

      {items.length > 0 && (
        <div className="space-y-2">
          {items.map((item, idx) => (
            <div key={idx} className="flex items-center gap-3 rounded-lg border p-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-medium">{item.file.name}</p>
                  <button
                    onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-muted-foreground hover:text-foreground"
                    aria-label="Remove"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all',
                      item.status === 'error' ? 'bg-destructive' : item.status === 'done' ? 'bg-green-500' : 'bg-primary'
                    )}
                    style={{ width: `${item.progress}%` }}
                  />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {item.status === 'uploading' && `Uploading... ${item.progress}%`}
                  {item.status === 'processing' && (
                    <span className="flex items-center gap-1">
                      <Loader2 className="h-3 w-3 animate-spin" /> Processing & indexing...
                    </span>
                  )}
                  {item.status === 'done' && 'Indexed and ready'}
                  {item.status === 'error' && 'Failed'}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
