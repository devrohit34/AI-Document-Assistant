export type DocumentStatus = 'uploading' | 'processing' | 'indexed' | 'failed';

export interface Profile {
  id: string;
  email: string | null;
  name: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface DocumentRecord {
  id: string;
  user_id: string;
  filename: string;
  original_filename: string;
  file_type: string;
  file_size: number;
  storage_path: string;
  status: DocumentStatus;
  page_count: number | null;
  chunk_count: number;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface DocumentChunk {
  id: string;
  document_id: string;
  user_id: string;
  content: string;
  embedding: number[] | null;
  page_number: number | null;
  chunk_index: number;
  section_title: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface Conversation {
  id: string;
  user_id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export type MessageRole = 'user' | 'assistant';

export interface Message {
  id: string;
  conversation_id: string;
  user_id: string;
  role: MessageRole;
  content: string;
  metadata: Record<string, unknown>;
  created_at: string;
  sources?: MessageSource[];
}

export interface MessageSource {
  id: string;
  message_id: string;
  document_id: string;
  chunk_id: string | null;
  page_number: number | null;
  section_title: string | null;
  relevance_score: number | null;
  text_preview: string;
  citation_index?: number | null;
  created_at: string;
  document?: Pick<DocumentRecord, 'id' | 'original_filename' | 'file_type'>;
}

export interface ChatStreamChunk {
  type: 'token' | 'sources' | 'done' | 'error';
  content?: string;
  sources?: MessageSource[];
  messageId?: string;
  error?: string;
}

export interface MatchResult {
  id: string;
  document_id: string;
  user_id: string;
  content: string;
  page_number: number | null;
  chunk_index: number;
  section_title: string | null;
  metadata: Record<string, unknown>;
  similarity: number;
}

export const SUPPORTED_FILE_TYPES = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  txt: 'text/plain',
  md: 'text/markdown',
  csv: 'text/csv',
} as const;

export const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20MB

export function getFileExtension(filename: string): string {
  const parts = filename.split('.');
  return parts.length > 1 ? parts.pop()!.toLowerCase() : '';
}

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export function getFileIcon(fileType: string): string {
  const iconMap: Record<string, string> = {
    pdf: 'PDF',
    docx: 'DOCX',
    txt: 'TXT',
    md: 'MD',
    csv: 'CSV',
  };
  return iconMap[fileType] || 'FILE';
}
