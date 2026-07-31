'use client';

import Link from 'next/link';
import {
  FileText,
  MessageSquare,
  Sparkles,
  Shield,
  Search,
  Zap,
  Github,
  ArrowRight,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ThemeToggle } from '@/components/theme-toggle';

const features = [
  {
    icon: FileText,
    title: 'Upload any document',
    description: 'PDF, DOCX, TXT, Markdown, and CSV. Drag-and-drop, multi-file upload with live progress and processing status.',
  },
  {
    icon: Search,
    title: 'Semantic retrieval',
    description: 'Your documents are chunked, embedded, and stored in a vector database for precise semantic search.',
  },
  {
    icon: MessageSquare,
    title: 'Chat with context',
    description: 'Ask questions in natural language and get answers grounded in your documents — never hallucinated.',
  },
  {
    icon: Sparkles,
    title: 'Source citations',
    description: 'Every answer cites its sources. Click a citation to jump to the exact passage and see it highlighted.',
  },
  {
    icon: Shield,
    title: 'Private by design',
    description: 'Row-level security isolates every user. Your documents are never accessible to anyone else.',
  },
  {
    icon: Zap,
    title: 'Streaming responses',
    description: 'Answers stream in token-by-token so you see results instantly, with a stop button when you\'ve had enough.',
  },
];

const steps = [
  { number: '01', title: 'Upload documents', description: 'Drag in your PDFs, Word docs, or text files.' },
  { number: '02', title: 'AI indexes them', description: 'Text is extracted, chunked, and embedded automatically.' },
  { number: '03', title: 'Ask questions', description: 'Chat naturally and get answers with clickable sources.' },
];

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 md:px-6">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <FileText className="h-5 w-5" />
            </div>
            <span className="text-lg font-semibold">AI Document Assistant</span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button variant="ghost" asChild className="hidden sm:flex">
              <Link href="/login">Sign in</Link>
            </Button>
            <Button asChild>
              <Link href="/register">Get started</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden border-b">
          <div className="absolute inset-0 -z-10 bg-gradient-to-br from-primary/5 via-transparent to-primary/5" />
          <div className="mx-auto max-w-6xl px-4 py-20 md:px-6 md:py-28">
            <div className="mx-auto max-w-3xl text-center">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border bg-muted/50 px-3 py-1 text-xs font-medium text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5" />
                Retrieval-Augmented Generation
              </div>
              <h1 className="text-4xl font-bold tracking-tight md:text-6xl">
                Chat with your documents.
                <span className="block text-muted-foreground">Grounded answers, cited sources.</span>
              </h1>
              <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
                Upload PDFs, Word files, and text documents, then ask questions in plain English.
                Get accurate answers backed by the exact passages they came from — no hallucinations.
              </p>
              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Button size="lg" asChild>
                  <Link href="/register">
                    Start for free <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
                <Button size="lg" variant="outline" asChild>
                  <Link href="/login">Sign in</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="mx-auto max-w-6xl px-4 py-20 md:px-6">
          <div className="mx-auto mb-14 max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight md:text-4xl">Everything you need to interrogate documents</h2>
            <p className="mt-4 text-muted-foreground">A complete RAG pipeline, from upload to cited answer.</p>
          </div>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <Card key={f.title} className="transition-shadow hover:shadow-md">
                <CardHeader>
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <f.icon className="h-5 w-5" />
                  </div>
                  <CardTitle className="text-lg">{f.title}</CardTitle>
                  <CardDescription className="leading-relaxed">{f.description}</CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section className="border-t bg-muted/20">
          <div className="mx-auto max-w-6xl px-4 py-20 md:px-6">
            <div className="mx-auto mb-14 max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight md:text-4xl">How it works</h2>
              <p className="mt-4 text-muted-foreground">Three steps from document to answer.</p>
            </div>
            <div className="grid gap-8 md:grid-cols-3">
              {steps.map((s) => (
                <div key={s.number} className="relative text-center">
                  <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground text-lg font-bold">
                    {s.number}
                  </div>
                  <h3 className="text-lg font-semibold">{s.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{s.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto max-w-6xl px-4 py-20 md:px-6">
          <div className="rounded-2xl border bg-gradient-to-br from-primary/10 via-background to-primary/5 p-10 text-center md:p-16">
            <h2 className="text-3xl font-bold tracking-tight md:text-4xl">Ready to chat with your documents?</h2>
            <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
              Create a free account and upload your first document in under a minute.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button size="lg" asChild>
                <Link href="/register">Get started free <ArrowRight className="ml-2 h-4 w-4" /></Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="https://github.com" target="_blank" rel="noopener noreferrer">
                  <Github className="mr-2 h-4 w-4" /> View source
                </Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t py-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 text-sm text-muted-foreground md:px-6">
          <span>AI Document Assistant</span>
          <span>Built with Next.js, Supabase &amp; pgvector</span>
        </div>
      </footer>
    </div>
  );
}
