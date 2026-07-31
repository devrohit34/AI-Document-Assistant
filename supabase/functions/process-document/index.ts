import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const MAX_FILE_SIZE = 20 * 1024 * 1024;
const SUPPORTED_TYPES = ["pdf", "docx", "txt", "md", "csv"];
const CHUNK_SIZE = Number(Deno.env.get("CHUNK_SIZE") ?? 1000);
const CHUNK_OVERLAP = Number(Deno.env.get("CHUNK_OVERLAP") ?? 200);
const EMBEDDING_MODEL = Deno.env.get("OPENAI_EMBEDDING_MODEL") ?? "text-embedding-3-small";
const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");

interface ProcessRequest {
  documentId: string;
  userId: string;
  fileName: string;
  fileType: string;
}

function splitText(text: string, chunkSize: number, overlap: number): string[] {
  if (!text.trim()) return [];
  const chunks: string[] = [];
  const sentences = text.match(/[^.!?]+[.!?]+|\S[^.!?]*$/g) ?? [text];
  let current = "";
  for (const sentence of sentences) {
    const candidate = current ? current + " " + sentence.trim() : sentence.trim();
    if (candidate.length > chunkSize && current) {
      chunks.push(current.trim());
      const words = current.split(" ");
      const overlapWords = words.slice(Math.max(0, words.length - Math.floor(overlap / 6)));
      current = overlapWords.join(" ") + " " + sentence.trim();
    } else {
      current = candidate;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks.filter((c) => c.length > 0);
}

async function extractTextFromTxt(buf: Uint8Array): Promise<{ text: string; pages: number }> {
  const text = new TextDecoder("utf-8").decode(buf);
  return { text, pages: 1 };
}

async function extractTextFromMd(buf: Uint8Array): Promise<{ text: string; pages: number }> {
  const text = new TextDecoder("utf-8").decode(buf);
  return { text, pages: 1 };
}

async function extractTextFromCsv(buf: Uint8Array): Promise<{ text: string; pages: number }> {
  const text = new TextDecoder("utf-8").decode(buf);
  const lines = text.split(/\r?\n/).filter(Boolean);
  const formatted = lines.map((line) => line.split(",").join(" | ")).join("\n\n");
  return { text: formatted, pages: 1 };
}

async function extractTextFromPdf(buf: Uint8Array): Promise<{ text: string; pages: number }> {
  const pdfjs = await import("npm:pdfjs-dist@4.7.76/legacy/build/pdf.mjs");
  const data = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const doc = await pdfjs.getDocument({ data }).promise;
  let fullText = "";
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item: any) => ("str" in item ? item.str : ""))
      .join(" ");
    fullText += `\n[PAGE ${i}]\n${pageText}\n`;
  }
  return { text: fullText, pages: doc.numPages };
}

async function extractTextFromDocx(buf: Uint8Array): Promise<{ text: string; pages: number }> {
  const mammoth = await import("npm:mammoth@1.8.0");
  const bufObj = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const result = await mammoth.extractRawText({ arrayBuffer: bufObj });
  return { text: result.value, pages: 1 };
}

async function getEmbeddings(texts: string[]): Promise<number[][]> {
  if (!OPENAI_API_KEY) throw new Error("OPENAI_API_KEY not configured");
  const resp = await fetch("https://api.openai.com/v1/embeddings", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model: EMBEDDING_MODEL, input: texts }),
  });
  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Embedding API error: ${resp.status} ${errText}`);
  }
  const data = await resp.json();
  return data.data.map((d: any) => d.embedding);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const { documentId, userId, fileName, fileType } = (await req.json()) as ProcessRequest;
    if (!documentId || !userId || !fileName || !fileType) {
      return new Response(
        JSON.stringify({ success: false, error: { code: "INVALID_REQUEST", message: "Missing required fields" } }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    if (!SUPPORTED_TYPES.includes(fileType)) {
      return new Response(
        JSON.stringify({ success: false, error: { code: "UNSUPPORTED_TYPE", message: `File type ${fileType} not supported` } }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? Deno.env.get("NEXT_PUBLIC_SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceKey) throw new Error("Supabase env not configured");
    const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

    await supabase.from("documents").update({ status: "processing" }).eq("id", documentId);

    const storagePath = `${userId}/${fileName}`;
    const { data: fileData, error: downloadErr } = await supabase.storage
      .from("documents")
      .download(storagePath);
    if (downloadErr || !fileData) throw new Error(`Storage download failed: ${downloadErr?.message}`);
    if (fileData.size > MAX_FILE_SIZE) throw new Error("File exceeds size limit");

    const buf = new Uint8Array(await fileData.arrayBuffer());

    let extracted: { text: string; pages: number };
    switch (fileType) {
      case "pdf": extracted = await extractTextFromPdf(buf); break;
      case "docx": extracted = await extractTextFromDocx(buf); break;
      case "txt": extracted = await extractTextFromTxt(buf); break;
      case "md": extracted = await extractTextFromMd(buf); break;
      case "csv": extracted = await extractTextFromCsv(buf); break;
      default: throw new Error(`Unsupported type: ${fileType}`);
    }

    const cleaned = extracted.text.replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
    if (!cleaned) throw new Error("No extractable text found in document");

    const chunks = splitText(cleaned, CHUNK_SIZE, CHUNK_OVERLAP);
    if (chunks.length === 0) throw new Error("Chunking produced no chunks");

    const batchSize = 100;
    const allEmbeddings: number[][] = [];
    for (let i = 0; i < chunks.length; i += batchSize) {
      const batch = chunks.slice(i, i + batchSize);
      const embeddings = await getEmbeddings(batch);
      allEmbeddings.push(...embeddings);
    }

    const rows = chunks.map((content, idx) => {
      const pageMatch = content.match(/^\[PAGE (\d+)\]/);
      const page = pageMatch ? Number(pageMatch[1]) : (idx === 0 ? 1 : null);
      const cleanContent = content.replace(/^\[PAGE \d+\]\s*/, "");
      return {
        document_id: documentId,
        user_id: userId,
        content: cleanContent,
        embedding: allEmbeddings[idx],
        page_number: page,
        chunk_index: idx,
        section_title: null,
        metadata: { chunk_size: cleanContent.length },
      };
    });

    const { error: insertErr } = await supabase.from("document_chunks").insert(rows);
    if (insertErr) throw new Error(`Chunk insert failed: ${insertErr.message}`);

    await supabase.from("documents").update({
      status: "indexed",
      page_count: extracted.pages,
      chunk_count: chunks.length,
    }).eq("id", documentId);

    return new Response(
      JSON.stringify({ success: true, data: { documentId, chunkCount: chunks.length, pageCount: extracted.pages } }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown processing error";
    try {
      const body = await req.clone().json();
      if (body?.documentId) {
        const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? Deno.env.get("NEXT_PUBLIC_SUPABASE_URL");
        const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
        if (supabaseUrl && serviceKey) {
          const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
          await supabase.from("documents").update({ status: "failed", metadata: { error: message } }).eq("id", body.documentId);
        }
      }
    } catch { /* ignore */ }

    return new Response(
      JSON.stringify({ success: false, error: { code: "DOCUMENT_PROCESSING_FAILED", message: "Unable to process this document." } }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
