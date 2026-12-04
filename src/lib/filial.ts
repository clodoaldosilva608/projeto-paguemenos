/**
 * Utilitários de filial — garante que apenas UUIDs válidos sejam usados em
 * colunas uuid do Postgres (filial_id). Códigos de loja ("7537") NUNCA devem
 * ir para o banco: causa "invalid input syntax for type uuid: 7537".
 *
 * Fonte da verdade: tabela `filiais` (id uuid, codigo text).
 */
import { supabase } from "@/integrations/supabase/client";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True apenas se `v` for um UUID válido (aceito por colunas uuid do Postgres). */
export function isUuid(v: string | null | undefined): boolean {
  return typeof v === "string" && UUID_RE.test(v);
}

let cacheFilialPadrao: string | null | undefined;

/**
 * Primeira filial ativa visível para o usuário (RLS limita ao tenant).
 * Substitui os antigos fallbacks hardcoded ("7537").
 */
export async function buscarFilialPadrao(): Promise<string | null> {
  if (cacheFilialPadrao !== undefined) return cacheFilialPadrao;
  try {
    const { data, error } = await (supabase as any).from("filiais").select("id").eq("ativa", true).limit(1);
    if (error) throw error;
    cacheFilialPadrao = (data?.[0]?.id as string | undefined) ?? null;
  } catch {
    cacheFilialPadrao = null;
  }
  return cacheFilialPadrao;
}

/**
 * filial_id válida para INSERT/UPDATE: o uuid do usuário (se houver) ou a
 * filial padrão do tenant. Retorna null se nada for resolvido — o chamador
 * deve bloquear a operação nesse caso.
 */
export async function filialIdValida(preferida?: string | null): Promise<string | null> {
  if (isUuid(preferida)) return preferida as string;
  return buscarFilialPadrao();
}
