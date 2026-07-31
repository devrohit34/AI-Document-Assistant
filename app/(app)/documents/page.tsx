'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  FileText,
  Search,
  MessageSquare,
  Download,
  Trash2,
  Pencil,
  RefreshCw,
  MoreVertical,
  Upload,
} from 'lucide-react';

import { useDocuments } from '@/hooks/use-documents';
import { FileUpload } from '@/components/file-upload';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { formatFileSize, type DocumentRecord, type DocumentStatus } from '@/types/database';

const statusVariant: Record<DocumentStatus, 'default' | 'secondary' | 'destructive'> = {
  indexed: 'default',
  processing: 'secondary',
  uploading: 'secondary',
  failed: 'destructive',
};

export default function DocumentsPage() {
  const { documents, loading, uploadFiles, renameDocument, deleteDocument, reprocess, getDownloadUrl } = useDocuments();
  const { toast } = useToast();
  const [search, setSearch] = React.useState('');
  const [typeFilter, setTypeFilter] = React.useState('all');
  const [sortBy, setSortBy] = React.useState('date');
  const [showUpload, setShowUpload] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<DocumentRecord | null>(null);
  const [renameTarget, setRenameTarget] = React.useState<DocumentRecord | null>(null);
  const [renameValue, setRenameValue] = React.useState('');

  const filtered = React.useMemo(() => {
    let result = documents.filter((d) =>
      d.original_filename.toLowerCase().includes(search.toLowerCase())
    );
    if (typeFilter !== 'all') result = result.filter((d) => d.file_type === typeFilter);
    result = [...result].sort((a, b) => {
      if (sortBy === 'name') return a.original_filename.localeCompare(b.original_filename);
      if (sortBy === 'size') return b.file_size - a.file_size;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
    return result;
  }, [documents, search, typeFilter, sortBy]);

  const handleDownload = async (doc: DocumentRecord) => {
    const url = await getDownloadUrl(doc);
    if (!url) {
      toast({ title: 'Download failed', variant: 'destructive' });
      return;
    }
    window.open(url, '_blank');
  };

  const handleRename = async () => {
    if (!renameTarget) return;
    const ok = await renameDocument(renameTarget.id, renameValue.trim() || renameTarget.original_filename);
    if (ok) setRenameTarget(null);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Documents</h1>
          <p className="text-muted-foreground">Upload, manage, and chat with your documents.</p>
        </div>
        <Button onClick={() => setShowUpload((s) => !s)}>
          <Upload className="mr-2 h-4 w-4" /> Upload
        </Button>
      </div>

      {showUpload && (
        <Card className="p-4">
          <FileUpload onUpload={uploadFiles} />
        </Card>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search documents..."
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-full sm:w-40">
            <SelectValue placeholder="File type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            <SelectItem value="pdf">PDF</SelectItem>
            <SelectItem value="docx">DOCX</SelectItem>
            <SelectItem value="txt">TXT</SelectItem>
            <SelectItem value="md">Markdown</SelectItem>
            <SelectItem value="csv">CSV</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sortBy} onValueChange={setSortBy}>
          <SelectTrigger className="w-full sm:w-40">
            <SelectValue placeholder="Sort by" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="date">Newest first</SelectItem>
            <SelectItem value="name">Name (A-Z)</SelectItem>
            <SelectItem value="size">Largest first</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="py-16 text-center text-muted-foreground">Loading documents...</div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed py-16 text-center">
          <FileText className="mx-auto h-10 w-10 text-muted-foreground/50" />
          <p className="mt-3 text-sm font-medium">
            {documents.length === 0 ? 'No documents yet' : 'No documents match your filters'}
          </p>
          <p className="text-xs text-muted-foreground">
            {documents.length === 0 ? 'Upload a document to get started.' : 'Try adjusting your search.'}
          </p>
          {documents.length === 0 && (
            <Button className="mt-4" onClick={() => setShowUpload(true)}>
              <Upload className="mr-2 h-4 w-4" /> Upload document
            </Button>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="hidden px-4 py-3 font-medium md:table-cell">Type</th>
                  <th className="hidden px-4 py-3 font-medium sm:table-cell">Size</th>
                  <th className="hidden px-4 py-3 font-medium lg:table-cell">Chunks</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="hidden px-4 py-3 font-medium lg:table-cell">Uploaded</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map((doc) => (
                  <tr key={doc.id} className="transition-colors hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <Link href={`/documents/${doc.id}`} className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-muted text-[10px] font-semibold uppercase">
                          {doc.file_type}
                        </div>
                        <span className="truncate font-medium hover:underline">{doc.original_filename}</span>
                      </Link>
                    </td>
                    <td className="hidden px-4 py-3 uppercase text-muted-foreground md:table-cell">{doc.file_type}</td>
                    <td className="hidden px-4 py-3 text-muted-foreground sm:table-cell">{formatFileSize(doc.file_size)}</td>
                    <td className="hidden px-4 py-3 text-muted-foreground lg:table-cell">{doc.chunk_count}</td>
                    <td className="px-4 py-3">
                      <Badge variant={statusVariant[doc.status]}>{doc.status}</Badge>
                    </td>
                    <td className="hidden px-4 py-3 text-muted-foreground lg:table-cell">
                      {new Date(doc.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <Link href={`/documents/${doc.id}`}><FileText className="mr-2 h-4 w-4" /> Open</Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem asChild>
                            <Link href={`/chat?doc=${doc.id}`}><MessageSquare className="mr-2 h-4 w-4" /> Chat</Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleDownload(doc)}>
                            <Download className="mr-2 h-4 w-4" /> Download
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => { setRenameTarget(doc); setRenameValue(doc.original_filename); }}>
                            <Pencil className="mr-2 h-4 w-4" /> Rename
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => reprocess(doc)}>
                            <RefreshCw className="mr-2 h-4 w-4" /> Reprocess
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive"
                            onClick={() => setDeleteTarget(doc)}
                          >
                            <Trash2 className="mr-2 h-4 w-4" /> Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete document?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes &quot;{deleteTarget?.original_filename}&quot; and all its indexed chunks. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => { if (deleteTarget) deleteDocument(deleteTarget.id); setDeleteTarget(null); }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={!!renameTarget} onOpenChange={(o) => !o && setRenameTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename document</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="rename">New name</Label>
            <Input id="rename" value={renameValue} onChange={(e) => setRenameValue(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameTarget(null)}>Cancel</Button>
            <Button onClick={handleRename}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
