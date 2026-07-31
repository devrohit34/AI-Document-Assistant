import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const TOP_K = Number(Deno.env.get("TOP_K") ?? 5);
const SIMILARITY_THRESHOLD = Number(Deno.env.get("SIMILARITY_THRESHOLD") ?? 0.35);
const EMBEDDING_MODEL = Deno.env.get("OPENAI_EMBEDDING_MODEL") ?? "text-embedding-3-small";
const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");

interface SearchRequest {
  query: string;
  userId: string;
  documentIds?: string[];
  topK?: number;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const { query, userId, documentIds, topK } = (await req.json()) as SearchRequest;
    if (!query?.trim() || !userId) {
      return new Response(
        JSON.stringify({ success: false, error: { code: "INVALID_REQUEST", message: "query and userId required" } }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    if (!OPENAI_API_KEY) throw new Error("OPENAI_API_KEY not configured");

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? Deno.env.get("NEXT_PUBLIC_SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceKey) throw new Error("Supabase env not configured");
    const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

    const embedResp = await fetch("https://api.openai.com/v1/embeddings", {
      method: "POST",
      headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: EMBEDDING_MODEL, input: [query] }),
    });
    if (!embedResp.ok) throw new Error(`Embedding error: ${embedResp.status}`);
    const embedData = await embedResp.json();
    const queryEmbedding = embedData.data[0].embedding;

    const { data: matches, error } = await supabase.rpc("match_documents", {
      query_embedding: queryEmbedding,
      match_user_id: userId,
      match_document_ids: documentIds ?? [],
      match_count: topK ?? TOP_K,
      match_threshold: SIMILARITY_THRESHOLD,
    });
    if (error) throw new Error(`Search failed: ${error.message}`);

    const docIds = [...new Set((matches ?? []).map((m: any) => m.document_id))];
    const { data: docs } = await supabase
      .from("documents")
      .select("id, original_filename, file_type")
      .in("id", docIds);

    const results = (matches ?? []).map((m: any) => ({
      ...m,
      document: docs?.find((d) => d.id === m.document_id),
    }));

    return new Response(
      JSON.stringify({ success: true, data: { results, query } }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Search failed";
    return new Response(
      JSON.stringify({ success: false, error: { code: "SEARCH_FAILED", message } }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
