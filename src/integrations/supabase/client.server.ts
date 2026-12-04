// Server-side Supabase client with service role key - bypasses RLS.
// Simplificado (2026-08-05): removido createSupabaseFetch que causava
// "Unregistered API key" ao deletar o header Authorization.
// 2026-12-04: resolve URL via config.ts (projeto ativo) — as env vars
// ainda apontavam para o projeto Supabase deletado. A SERVICE_ROLE_KEY
// continua vinda de env (segredo — nunca versionar).
import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';
import { resolveSupabaseConfig } from './config';

function createSupabaseAdminClient() {
  const { url: SUPABASE_URL } = resolveSupabaseConfig(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_PUBLISHABLE_KEY,
  );
  const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('Configuração do Supabase ausente.');
  }

  return createClient<Database>(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      storage: undefined,
      persistSession: false,
      autoRefreshToken: false,
    }
  });
}

let _supabaseAdmin: ReturnType<typeof createSupabaseAdminClient> | undefined;

export const supabaseAdmin = new Proxy({} as ReturnType<typeof createSupabaseAdminClient>, {
  get(_, prop, receiver) {
    if (!_supabaseAdmin) _supabaseAdmin = createSupabaseAdminClient();
    return Reflect.get(_supabaseAdmin, prop, receiver);
  },
});
