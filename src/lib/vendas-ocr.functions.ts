// =============================================================
// ORION · OCR da planilha de vendas diária via IA (Gemini visão)
// Lê a chave PRÓPRIA do usuário (user_ai_keys) e, como fallback,
// a config global (ai_config). Extrai linhas com data + categoria
// (faturamento / marcas_exclusivas / genericos / super_desconto).
// =============================================================
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { applyRateLimit } from "@/lib/rate-limit";
import { resolverChaveIA, GEMINI_MODELS_FALLBACK } from "./ia-user.functions";

export const CATEGORIAS_PLANILHA = [
  "faturamento",
  "marcas_exclusivas",
  "genericos",
  "super_desconto",
] as const;

export interface LinhaExtraida {
  data: string;
  categoria: string;
  valor: number;
  qtdClientes: number;
}

export interface OCRResult {
  linhas: LinhaExtraida[];
  modelo: string;
  erro?: string;
}

const ocrInputSchema = z.object({
  imageDataUrl: z
    .string()
    .min(1, "imageDataUrl é obrigatório")
    .max(11_000_000, "Imagem muito grande (máx 11MB)")
    .refine(
      (v) => /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(v),
      "imageDataUrl deve ser uma imagem base64",
    ),
});

const PROMPT_OCR =
  "Você é um extrator de dados de fotos da planilha de vendas diária de uma farmácia " +
  "(colunas típicas: Data, Faturamento, Marcas Exclusivas, Genéricos/Similares, Super Desconto, " +
  "nº de clientes, ticket médio). Extraia TODAS as linhas visíveis da tabela. " +
  'Responda APENAS com JSON válido: {"linhas":[{"data":"YYYY-MM-DD",' +
  '"categoria":"faturamento|marcas_exclusivas|genericos|super_desconto","valor":0.00,"qtdClientes":0}]}. ' +
  "Regras: valores em número (ponto decimal, ignore R$ e pontos de milhar); coluna de clientes " +
  "vazia = 0; linha só com total do dia = categoria faturamento; não invente linhas; " +
  "datas incompletas (só dia/mês) complete com o ano corrente.";

export const extractVendasFromImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) => ocrInputSchema.parse(v))
  .handler(async ({ data, context }): Promise<OCRResult> => {
    await applyRateLimit(getRequest(), "ocr", 20, 60_000);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const chave = await resolverChaveIA(supabaseAdmin, context.userId);
    if (!chave?.apiKey) {
      throw new Error(
        "Nenhuma API key configurada. Crie sua chave gratuita no Google AI Studio (aba Configurações de IA) e salve em Minha chave.",
      );
    }

    const baseUrl =
      chave.origem === "usuario"
        ? chave.baseUrl!
        : chave.baseUrl || "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
    const modelos = [
      chave.model,
      ...GEMINI_MODELS_FALLBACK.filter((m) => m !== chave.model),
    ];

    let ultimoErro = "";
    for (const mdl of modelos) {
      try {
        const { fetchWithRetry } = await import("@/lib/fetch-with-timeout");
        const resp = await fetchWithRetry(
          baseUrl,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${chave.apiKey}`,
            },
            body: JSON.stringify({
              model: mdl,
              messages: [
                { role: "system", content: PROMPT_OCR },
                {
                  role: "user",
                  content: [
                    { type: "text", text: "Extraia as linhas de vendas desta foto da planilha diária:" },
                    { type: "image_url", image_url: { url: data.imageDataUrl } },
                  ],
                },
              ],
              temperature: 0.1,
              max_tokens: 4000,
            }),
          },
          { retries: 1, timeout: 60_000, backoff: 2000 },
        );

        if (!resp.ok) {
          ultimoErro = `${mdl}: ${resp.status} ${(await resp.text().catch(() => "")).slice(0, 160)}`;
          continue;
        }

        const json = await resp.json();
        const content: string = json.choices?.[0]?.message?.content || "";
        let linhas: LinhaExtraida[] = [];
        const match = content.match(/\{[\s\S]*\}/);
        if (match) {
          const parsed = JSON.parse(match[0]);
          for (const l of parsed.linhas ?? []) {
            const categoria = CATEGORIAS_PLANILHA.includes(l.categoria)
              ? l.categoria
              : "faturamento";
            linhas.push({
              data: String(l.data ?? "").slice(0, 10),
              categoria,
              valor: Number(l.valor) || 0,
              qtdClientes: Math.max(0, Math.trunc(Number(l.qtdClientes) || 0)),
            });
          }
        }
        return { linhas, modelo: mdl };
      } catch (e: any) {
        ultimoErro = `${mdl}: ${e?.message || String(e)}`;
      }
    }

    return { linhas: [], modelo: modelos[0], erro: ultimoErro || "Falha na leitura da imagem." };
  });
