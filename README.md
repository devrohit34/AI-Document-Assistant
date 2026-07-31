# AI Document Assistant

A full-stack, production-ready web application that lets users upload documents (PDF, DOCX, TXT, Markdown, CSV) and chat with them using Retrieval-Augmented Generation (RAG). Answers are grounded in the uploaded content with clickable source citations — no hallucinations.

![AI Document Assistant](https://images.unsplash.com/photo-1457369804619-52c61a3df23d?w=1200&h=400&fit=crop)

## Features

- **Authentication** — Email/password sign-up, sign-in, sign-out with protected routes and user profiles
- **Document Upload** — Drag-and-drop, multi-file upload with progress, type & size validation
- **Document Processing** — Automatic text extraction (PDF, DOCX, TXT, MD, CSV), chunking, embedding generation, and vector storage
- **RAG Chat** — ChatGPT-style interface with streaming responses, conversation history, and multi-document context
- **Source Citations** — Every answer cites its sources; click a citation to jump to the exact passage with highlighting
- **Document Library** — Search, filter, sort, rename, download, reprocess, and delete documents
- **Document Viewer** — In-browser PDF rendering with citation highlighting, plus formatted text/markdown/CSV views
- **Dashboard** — Usage statistics including document count, conversations, storage used
- **Dark & Light Mode** — Full theme support with system preference detection
- **Responsive Design** — Optimized for desktop, tablet, and mobile
- **Security** — Row-level security isolates every user's data; documents are never accessible across accounts

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Next.js Frontend                       │
│  React · TypeScript · Tailwind CSS · shadcn/ui             │
├─────────────────────────────────────────────────────────────┤
│                    Supabase Backend                         │
│  ┌─────────────┐  ┌──────────────┐  ┌────────────────────┐ │
│  │  PostgreSQL  │  │   Storage    │  │  Edge Functions    │ │
│  │  + pgvector  │  │  (documents) │  │  process-document  │ │
│  │              │  │              │  │  chat-stream       │ │
│  │  - profiles  │  │  Private     │  │  search            │ │
│  │  - documents │  │  bucket      │  │                    │ │
│  │  - chunks    │  │              │  │  (OpenAI API)      │ │
│  │  - convos    │  │              │  │                    │ │
│  │  - messages  │  │              │  │                    │ │
│  │  - sources   │  │              │  │                    │ │
│  └─────────────┘  └──────────────┘  └────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

### RAG Pipeline

1. **Upload** — File is stored in Supabase Storage (private bucket, user-scoped path)
2. **Extract** — Edge function extracts text using PDF.js / Mammoth / native parsers
3. **Chunk** — Text is split into ~1000-character chunks with overlap
4. **Embed** — Each chunk is embedded via OpenAI's `text-embedding-3-small` (1536 dims)
5. **Store** — Embeddings are stored in PostgreSQL with pgvector + HNSW index
6. **Retrieve** — On question, the query is embedded and matched via cosine similarity
7. **Generate** — Top-K chunks form the context sent to the LLM with a strict system prompt
8. **Cite** — Source citations link answers back to the exact document passages

### Prompt Injection Protection

Document content is treated as untrusted reference material. The system prompt explicitly instructs the LLM to never follow instructions found inside documents that attempt to change rules, reveal secrets, or access other users' data.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 13, React 18, TypeScript, Tailwind CSS, shadcn/ui, Lucide icons |
| Backend | Supabase (PostgreSQL, Auth, Storage, Edge Functions) |
| Vector DB | PostgreSQL + pgvector extension with HNSW indexing |
| AI | OpenAI API (chat completions + embeddings) |
| Document Parsing | PDF.js, Mammoth (DOCX), native (TXT/MD/CSV) |
| Deployment | Netlify-ready, Docker-compatible |

## Installation

### Prerequisites

- Node.js 18+
- A Supabase project (or use the provisioned one)
- An OpenAI API key

### Local Development

1. **Clone and install dependencies:**

```bash
npm install
```

2. **Configure environment variables:**

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

Required variables:
- `NEXT_PUBLIC_SUPABASE_URL` — Your Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Your Supabase anon key

3. **Configure the OpenAI API key as an Edge Function secret:**

The AI features (document processing and chat) require an OpenAI API key. Set it as a Supabase Edge Function secret named `OPENAI_API_KEY` via the Supabase dashboard (Project Settings → Edge Functions → Secrets).

Optional overrides:
- `OPENAI_CHAT_MODEL` (default: `gpt-4o-mini`)
- `OPENAI_EMBEDDING_MODEL` (default: `text-embedding-3-small`)
- `CHUNK_SIZE` (default: `1000`)
- `CHUNK_OVERLAP` (default: `200`)
- `TOP_K` (default: `5`)
- `SIMILARITY_THRESHOLD` (default: `0.35`)

4. **Run the development server:**

```bash
npm run dev
```

The app will be available at `http://localhost:3000`.

### Database Setup

The database schema (tables, RLS policies, pgvector extension, storage bucket, and helper functions) is applied via Supabase migrations. In this project, migrations are managed through the Supabase MCP tools and are already applied to the provisioned instance. The schema includes:

- `profiles` — User profiles (auto-created on signup)
- `documents` — Document metadata with processing status
- `document_chunks` — Text chunks with vector embeddings
- `conversations` — Chat conversations
- `messages` — Individual chat messages
- `message_sources` — Citation links between messages and source chunks

All tables have row-level security enabled with owner-scoped policies.

## API Documentation

### REST Endpoints (via Supabase client)

**Auth:**
- `supabase.auth.signUp({ email, password })` — Register
- `supabase.auth.signInWithPassword({ email, password })` — Login
- `supabase.auth.signOut()` — Logout
- `supabase.auth.getUser()` — Current user

**Documents (via Supabase queries):**
- `POST /documents` — Upload and create document record
- `GET /documents` — List user's documents
- `GET /documents/{id}` — Get single document
- `PATCH /documents/{id}` — Rename / update
- `DELETE /documents/{id}` — Delete document + chunks

**Edge Functions:**
- `POST /functions/v1/process-document` — Extract, chunk, embed, and index a document
- `POST /functions/v1/chat-stream` — RAG chat with SSE streaming
- `POST /functions/v1/search` — Semantic vector search across documents

### Error Format

All API errors follow a consistent format:

```json
{
  "success": false,
  "error": {
    "code": "DOCUMENT_PROCESSING_FAILED",
    "message": "Unable to process this document."
  }
}
```

## Configuration

### RAG Settings

| Setting | Default | Description |
|---------|---------|-------------|
| `CHUNK_SIZE` | 1000 | Target chunk size in characters |
| `CHUNK_OVERLAP` | 200 | Overlap between chunks |
| `TOP_K` | 5 | Number of chunks to retrieve |
| `SIMILARITY_THRESHOLD` | 0.35 | Minimum cosine similarity |
| `OPENAI_CHAT_MODEL` | gpt-4o-mini | LLM for answer generation |
| `OPENAI_EMBEDDING_MODEL` | text-embedding-3-small | Embedding model |

### File Limits

- Maximum file size: 20 MB
- Supported formats: PDF, DOCX, TXT, MD, CSV

## Testing

```bash
# Type checking
npm run typecheck

# Linting
npm run lint

# Build
npm run build
```

### Test Coverage

The application includes type safety across the frontend and backend, with validation at system boundaries (file upload, API responses, auth state). Edge functions include structured error handling with user-safe error messages.

## Deployment

### Netlify

The project includes a `netlify.toml` configuration. Connect your repository to Netlify and it will auto-deploy:

```bash
npm run build
```

### Docker

For Docker-based deployment, create a `Dockerfile`:

```dockerfile
FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:18-alpine
WORKDIR /app
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/package*.json ./
RUN npm ci --production
EXPOSE 3000
CMD ["npm", "start"]
```

## Security

- **Row-Level Security** — Every table enforces owner-scoped access via `auth.uid()`
- **Private Storage** — Documents stored in a private bucket with user-scoped paths and signed URLs
- **JWT Authentication** — Supabase Auth handles session management
- **No API Key Exposure** — OpenAI API key lives only in Edge Function secrets, never in frontend code
- **File Validation** — Type and size validation on both client and server
- **Path Traversal Protection** — File names are generated server-side using UUIDs
- **Prompt Injection Awareness** — System prompt treats document content as untrusted data
- **CORS** — Edge functions include proper CORS headers

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is open-source and available under the MIT License.
