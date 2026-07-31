'use client';

import * as React from 'react';
import Link from 'next/link';
import { FileText, MessageSquare, Library, HardDrive, ArrowRight, Upload } from 'lucide-react';

import { supabase } from '@/lib/supabase';
import { useAuth } from '@/components/auth-provider';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatFileSize, type DocumentRecord, type Conversation } from '@/types/database';

interface Stats {
  totalDocuments: number;
  indexedDocuments: number;
  totalConversations: number;
  totalQuestions: number;
  storageUsed: number;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = React.useState<Stats | null>(null);
  const [recentDocs, setRecentDocs] = React.useState<DocumentRecord[]>([]);
  const [recentConvs, setRecentConvs] = React.useState<Conversation[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    (async () => {
      if (!user) return;
      const [docs, convs, msgs] = await Promise.all([
        supabase.from('documents').select('*').order('created_at', { ascending: false }).limit(5),
        supabase.from('conversations').select('*').order('updated_at', { ascending: false }).limit(5),
        supabase.from('messages').select('id', { count: 'exact', head: true }),
      ]);

      const allDocs = docs.data as DocumentRecord[];
      const allConvs = convs.data as Conversation[];
      setRecentDocs(allDocs);
      setRecentConvs(allConvs);
      setStats({
        totalDocuments: allDocs.length,
        indexedDocuments: allDocs.filter((d) => d.status === 'indexed').length,
        totalConversations: allConvs.length,
        totalQuestions: msgs.count ?? 0,
        storageUsed: allDocs.reduce((sum, d) => sum + (d.file_size ?? 0), 0),
      });
      setLoading(false);
    })();
  }, [user]);

  if (loading) {
    return <div className="flex h-full items-center justify-center p-8 text-muted-foreground">Loading dashboard...</div>;
  }

  const statCards = [
    { label: 'Total documents', value: stats?.totalDocuments ?? 0, icon: Library, href: '/documents' },
    { label: 'Documents processed', value: stats?.indexedDocuments ?? 0, icon: FileText, href: '/documents' },
    { label: 'Conversations', value: stats?.totalConversations ?? 0, icon: MessageSquare, href: '/chat' },
    { label: 'Storage used', value: formatFileSize(stats?.storageUsed ?? 0), icon: HardDrive, href: '/documents' },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-8 p-4 md:p-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Dashboard</h1>
          <p className="text-muted-foreground">Welcome back. Here&apos;s an overview of your workspace.</p>
        </div>
        <Button asChild>
          <Link href="/documents"><Upload className="mr-2 h-4 w-4" /> Upload documents</Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((s) => (
          <Card key={s.label} className="transition-shadow hover:shadow-md">
            <CardContent className="flex items-center justify-between p-6">
              <div>
                <p className="text-sm text-muted-foreground">{s.label}</p>
                <p className="mt-1 text-2xl font-bold">{s.value}</p>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <s.icon className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Recent documents</CardTitle>
              <CardDescription>Your latest uploads</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/documents">View all <ArrowRight className="ml-1 h-3 w-3" /></Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {recentDocs.length === 0 ? (
              <div className="rounded-lg border border-dashed py-10 text-center">
                <FileText className="mx-auto h-8 w-8 text-muted-foreground/50" />
                <p className="mt-2 text-sm text-muted-foreground">No documents yet</p>
                <Button asChild variant="outline" size="sm" className="mt-3">
                  <Link href="/documents">Upload your first document</Link>
                </Button>
              </div>
            ) : (
              recentDocs.map((doc) => (
                <Link
                  key={doc.id}
                  href={`/documents/${doc.id}`}
                  className="flex items-center justify-between rounded-lg border p-3 transition-colors hover:bg-accent"
                >
                  <div className="flex items-center gap-3 overflow-hidden">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-muted text-xs font-semibold uppercase">
                      {doc.file_type}
                    </div>
                    <div className="overflow-hidden">
                      <p className="truncate text-sm font-medium">{doc.original_filename}</p>
                      <p className="text-xs text-muted-foreground">{formatFileSize(doc.file_size)}</p>
                    </div>
                  </div>
                  <Badge variant={doc.status === 'indexed' ? 'default' : doc.status === 'failed' ? 'destructive' : 'secondary'}>
                    {doc.status}
                  </Badge>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Recent conversations</CardTitle>
              <CardDescription>Your latest chats</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/chat">View all <ArrowRight className="ml-1 h-3 w-3" /></Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {recentConvs.length === 0 ? (
              <div className="rounded-lg border border-dashed py-10 text-center">
                <MessageSquare className="mx-auto h-8 w-8 text-muted-foreground/50" />
                <p className="mt-2 text-sm text-muted-foreground">No conversations yet</p>
                <Button asChild variant="outline" size="sm" className="mt-3">
                  <Link href="/chat">Start chatting</Link>
                </Button>
              </div>
            ) : (
              recentConvs.map((conv) => (
                <Link
                  key={conv.id}
                  href={`/chat/${conv.id}`}
                  className="flex items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-accent"
                >
                  <MessageSquare className="h-5 w-5 shrink-0 text-muted-foreground" />
                  <div className="overflow-hidden">
                    <p className="truncate text-sm font-medium">{conv.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(conv.updated_at).toLocaleDateString()}
                    </p>
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
