// =====================================================================
// Configuração central do projeto Supabase do Orion (projeto-Paguemenos).
//
// ⚠️ HISTÓRICO (2026-12-04): o projeto Supabase original
//    (wfvihysxlzkwwrwobmpv) foi DELETADO, mas as env vars de build do
//    Vercel ainda apontavam para ele — o que impedia TODO login
//    ("E-mail ou senha inválidos" pois a requisição nem chegava a um
//    backend vivo). O app foi repontado para o projeto ativo abaixo,
//    que contém a organização "Paguemenos 7537" e os colaboradores
//    criados pelo gestor.
//
//    Regra: se as env vars estiverem válidas (apontando para qualquer
//    outro projeto), elas vencem; se estiverem ausentes ou apontarem
//    para o projeto morto, as constantes LIVE_* são usadas.
//    Para trocar de projeto no futuro: atualize as env vars do Vercel
//    OU as constantes LIVE_* abaixo.
// =====================================================================

const DEAD_PROJECT_REF = 'wfvihysxlzkwwrwobmpv';

export const LIVE_SUPABASE_URL = 'https://jqvpdqgpqglbyzgehokx.supabase.co';

// Chave pública (anon) do projeto ativo — pode ser exposta no client.
export const LIVE_SUPABASE_PUBLISHABLE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpxdnBkcWdwcWdsYnl6Z2Vob2t4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzMzIwMjgsImV4cCI6MjExMTkwODAyOH0.NMLLGj8A8kswmRnv30b2YeuEEMCCLwbRRo7hjbJ4K8Q';

export interface ResolvedSupabaseConfig {
  url: string;
  publishableKey: string;
}

/**
 * Resolve URL + chave pública a partir de env vars (build/runtime),
 * com fallback determinístico para o projeto ativo quando as env vars
 * estiverem ausentes ou apontarem para o projeto deletado.
 */
export function resolveSupabaseConfig(
  envUrl?: string,
  envPublishableKey?: string,
): ResolvedSupabaseConfig {
  const url = envUrl?.trim();
  const key = envPublishableKey?.trim();
  if (url && key && !url.includes(DEAD_PROJECT_REF)) {
    return { url, publishableKey: key };
  }
  return { url: LIVE_SUPABASE_URL, publishableKey: LIVE_SUPABASE_PUBLISHABLE_KEY };
}
