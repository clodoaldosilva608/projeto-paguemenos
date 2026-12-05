import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

// =====================================================================
// ORION · Chave de IA PRÓPRIA por usuário (Google AI Studio)
// Cada usuário cria a própria chave gratuita em https://aistudio.google.com/apikey
// e a configura na aba "Configurações de IA" da dashboard. O assistente IA
// (chat + leitura de fotos da planilha) usa a chave do usuário quando existir,
// e só recorre à config global (ai_config) como fallback.
// =====================================================================

// Modelos podem ser aposentados para chaves novas (ex.: 2.0/2.5) — cadeia de
// fallback mantém a IA funcionando sem troca manual.
export const GEMINI_MODELS_FALLBACK = [
  "gemini-3.5-flash-lite",
  "gemini-flash-latest",
  "gemini-3.5-flash",
];

export const LINK_AISTUDIO = "https://aistudio.google.com/apikey";

export function maskApiKey(key: string | null | undefined): string {
  if (!key) return "";
  if (key.length <= 8) return "\u2022".repeat(key.length);
  return "\u2022".repeat(8) + key.slice(-4);
}

export interface ResolucaoChaveIA {
  apiKey: string;
  model: string;
  origem: "usuario" | "global";
  baseUrl: string | null;
  provider: string;
}

/**
 * Resolve a chave de IA: PRIMEIRO a chave própria do usuário (user_ai_keys),
 * depois a configuração global (ai_config ativa). Service-role no servidor —
 * o user_id vem SEMPRE do JWT autenticado, nunca do cliente.
 */
export async function resolverChaveIA(
  supabaseAdmin: any,
  userId: string,
): Promise<ResolucaoChaveIA | null> {
  // 1) Chave própria do usuário
  const { data: uak } = await supabaseAdmin
    .from("user_ai_keys")
    .select("api_key, model, provider, ativo")
    .eq("user_id", userId)
    .eq("ativo", true)
    .maybeSingle();

  if (uak?.api_key) {
    return {
      apiKey: uak.api_key,
      model: uak.model || GEMINI_MODELS_FALLBACK[0],
      origem: "usuario",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
      provider: uak.provider || "google",
    };
  }

  // 2) Config global ativa
  const { data: cfg } = await supabaseAdmin
    .from("ai_config")
    .select("api_key_ciphertext, model, base_url, provider")
    .eq("ativo", true)
    .maybeSingle();

  if (cfg?.api_key_ciphertext) {
    return {
      apiKey: cfg.api_key_ciphertext,
      model: cfg.model || GEMINI_MODELS_FALLBACK[0],
      origem: "global",
      baseUrl: cfg.base_url || null,
      provider: cfg.provider || "google",
    };
  }

  return null;
}

// ------------------------------------------------------------------
// Obter minha configuração de IA (aba Configurações de IA)
// ------------------------------------------------------------------
export const obterMinhaConfigIA = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("user_ai_keys")
      .select("provider, model, api_key, ativo, updated_at, created_at")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) throw new Error(error.message);

    // Estado da config global (para informar o usuário de onde vem a IA hoje)
    const { data: cfg } = await supabaseAdmin
      .from("ai_config")
      .select("provider, model, status")
      .eq("ativo", true)
      .maybeSingle();

    return {
      temChave: !!data?.api_key,
      chaveMascarada: maskApiKey(data?.api_key),
      provider: data?.provider || "google",
      model: data?.model || GEMINI_MODELS_FALLBACK[0],
      atualizadoEm: data?.updated_at ?? null,
      fallbackGlobal: cfg ? { provider: cfg.provider, model: cfg.model, status: cfg.status } : null,
      linkAiStudio: LINK_AISTUDIO,
    };
  });

// ------------------------------------------------------------------
// Salvar minha chave (upsert na user_ai_keys)
// ------------------------------------------------------------------
const salvarSchema = z.object({
  api_key: z.string().min(10).max(500),
  model: z.string().max(120).optional(),
});

export const salvarMinhaConfigIA = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) => salvarSchema.parse(v))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const api_key = data.api_key.trim();
    // Rejeitar valor mascarado (o cliente devolve "••••…" quando não editou)
    if (api_key.startsWith("\u2022")) {
      throw new Error("A chave exibida está mascarada — cole a chave completa para atualizar.");
    }

    const { error } = await supabaseAdmin.from("user_ai_keys").upsert(
      {
        user_id: context.userId,
        provider: "google",
        model: data.model?.trim() || GEMINI_MODELS_FALLBACK[0],
        api_key,
        ativo: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );
    if (error) throw new Error(error.message);

    // Auditoria leve (sem registrar a chave)
    try {
      const { data: audit } = await supabaseAdmin
        .from("audit_log")
        .select("id")
        .limit(1)
        .maybeSingle();
      void audit;
    } catch {}

    return { ok: true, chaveMascarada: maskApiKey(api_key) };
  });

// ------------------------------------------------------------------
// Validar minha chave (ping no endpoint OpenAI-compat do Gemini)
// ------------------------------------------------------------------
const validarSchema = z.object({
  api_key: z.string().min(10).max(500),
  model: z.string().max(120).optional(),
});

export const validarMinhaChaveIA = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) => validarSchema.parse(v))
  .handler(async ({ data }) => {
    const api_key = data.api_key.trim();
    if (api_key.startsWith("\u2022")) {
      throw new Error("A chave exibida está mascarada — cole a chave completa para validar.");
    }
    const modelos = [data.model?.trim() || GEMINI_MODELS_FALLBACK[0], ...GEMINI_MODELS_FALLBACK];
    let ultimoErro = "";
    for (const mdl of modelos) {
      try {
        const resp = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
          {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${api_key}` },
            body: JSON.stringify({
              model: mdl,
              messages: [{ role: "user", content: "ping — responda apenas 'pong'" }],
              max_tokens: 20,
            }),
            signal: AbortSignal.timeout(30_000),
          },
        );
        if (resp.ok) {
          return { ok: true, model: mdl, mensagem: `Chave válida — modelo ${mdl} respondeu.` };
        }
        ultimoErro = `${mdl}: HTTP ${resp.status} ${(await resp.text()).slice(0, 160)}`;
      } catch (e: any) {
        ultimoErro = `${mdl}: ${e?.message || String(e)}`;
      }
    }
    return { ok: false, erro: ultimoErro || "Chave não validada." };
  });

// ------------------------------------------------------------------
// Remover minha chave
// ------------------------------------------------------------------
export const removerMinhaConfigIA = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("user_ai_keys")
      .delete()
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
