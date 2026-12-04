import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { useServerFn } from "@tanstack/react-start";
import { buscarEmailPorMatricula } from "@/lib/login-matricula.functions";
import { ShieldCheck, User, ArrowLeft } from "lucide-react";

/**
 * /auth — Autenticação POR CARGO.
 *
 * Fluxo pedido pelo gestor: o usuário chega pela landing page, escolhe o cargo
 * que exerce na empresa e entra na página de autenticação correspondente:
 *  - Gestor/Gerente → e-mail + senha (organização e acessos já criados pelo gestor);
 *  - Colaborador (vendedor, supervisor, farmacêutica) → primeiro nome + matrícula
 *    (credencial criada pelo gestor na aba Credenciais).
 */

export const Route = createFileRoute("/auth")({
  component: AuthPage,
  validateSearch: (s: Record<string, unknown>) => ({
    mode: (s.mode as "signin" | "signup" | "recover" | undefined) || "signin",
    cargo: (s.cargo as "gestor" | "colaborador" | undefined),
  }),
  head: () => ({
    meta: [
      { title: "Entrar por Cargo — Orion Dashboard" },
      { name: "description", content: "Acesse sua conta Orion pelo seu cargo: gestor ou colaborador. Metas, vendas e performance da equipe em tempo real." },
      { property: "og:title", content: "Entrar por Cargo — Orion Dashboard" },
      { property: "og:description", content: "Faça login no Orion como gestor ou colaborador." },
      { property: "og:type", content: "website" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

type Cargo = "gestor" | "colaborador";

function AuthPage() {
  const navigate = useNavigate();
  const search = useSearch({ from: "/auth" });
  const { login, loginGoogle, cadastrar, autenticado, carregando, erro } = useAuth();
  const fnBuscarMatricula = useServerFn(buscarEmailPorMatricula);
  const [modo, setModo] = useState<"signin" | "signup" | "recover">(search.mode);
  const [cargo, setCargo] = useState<Cargo | null>(search.cargo ?? null);
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [nome, setNome] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (autenticado) navigate({ to: "/" }); }, [autenticado, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setMsg(null); setBusy(true);
    try {
      if (modo === "signin") {
        if (cargo === "colaborador") {
          // Colaborador: primeiro nome + matrícula (credencial criada pelo gestor)
          try {
            const r = await fnBuscarMatricula({ data: { primeiro_nome: email.trim(), matricula: senha.trim() } });
            const ok = await login(r.email, senha.trim());
            if (ok) navigate({ to: "/" });
          } catch (err: any) {
            setMsg(err.message || "Erro ao validar credenciais por matrícula.");
          }
        } else {
          // Gestor (ou fallback): e-mail + senha
          const ok = await login(email, senha);
          if (ok) navigate({ to: "/" });
        }
      } else if (modo === "signup") {
        const erroSenha = validarSenhaForte(senha);
        if (erroSenha) { setMsg(erroSenha); return; }
        const ok = await cadastrar(email, senha, nome || email.split("@")[0]);
        if (ok === "aguardando_aprovacao" as any) setMsg("✅ Conta criada! Aguardando aprovação do gestor. Você poderá fazer login após ser aprovado."); else if (ok) setMsg("Conta criada! Faça login.");
      } else {
        const { supabase } = await import("@/integrations/supabase/client");
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) setMsg(error.message); else setMsg("Se este e-mail existe, enviamos um link para redefinir a senha.");
      }
    } finally { setBusy(false); }
  };

  // ------------------------------------------------------------------
  // PASSO 1 — Seleção do cargo (apenas no modo signin sem cargo definido)
  // ------------------------------------------------------------------
  if (modo === "signin" && !cargo) {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-slate-950 via-[#0a1628] to-slate-900 p-4">
        <div className="pointer-events-none absolute inset-0 opacity-20"><div className="h-full w-full" style={{ backgroundImage: "radial-gradient(circle at 1px 1px, rgba(99,102,241,0.3) 1px, transparent 0)", backgroundSize: "40px 40px" }} /></div>
        <div className="pointer-events-none absolute left-1/4 top-1/4 h-96 w-96 rounded-full bg-blue-600/10 blur-[120px]" />
        <div className="pointer-events-none absolute bottom-1/4 right-1/4 h-96 w-96 rounded-full bg-indigo-600/10 blur-[120px]" />

        <motion.div initial={{ opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.5 }} className="relative z-10 w-full max-w-lg">
          <div className="mb-8 text-center">
            <img src="/assets/images/orion_logo.png" alt="ORION Logo" className="mx-auto h-20 w-auto drop-shadow-[0_0_20px_rgba(0,255,255,0.2)]" />
            <h1 className="mt-4 font-display text-2xl text-white sm:text-3xl">Qual é o seu cargo na empresa?</h1>
            <p className="mt-1 text-sm text-slate-400 dark:text-slate-500">
              A organização e as credenciais já foram criadas pelo gestor. Escolha como você acessa.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setCargo("gestor")}
              className="group rounded-2xl border border-white/10 bg-white/5 p-6 text-left shadow-2xl backdrop-blur-xl transition hover:border-blue-500/40 hover:bg-blue-500/10"
            >
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500/15 text-blue-400 transition group-hover:bg-blue-500/25">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <h2 className="font-display text-lg font-bold text-white">Gestor / Gerente</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Administra a organização, metas, equipes e credenciais dos colaboradores.
              </p>
              <p className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-blue-400">
                Entrar com e-mail e senha <span aria-hidden>→</span>
              </p>
            </button>

            <button
              type="button"
              onClick={() => setCargo("colaborador")}
              className="group rounded-2xl border border-white/10 bg-white/5 p-6 text-left shadow-2xl backdrop-blur-xl transition hover:border-emerald-500/40 hover:bg-emerald-500/10"
            >
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 transition group-hover:bg-emerald-500/25">
                <User className="h-6 w-6" />
              </div>
              <h2 className="font-display text-lg font-bold text-white">Colaborador</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Vendedor(a), supervisor(a) ou farmacêutica — credencial criada pelo gestor.
              </p>
              <p className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                Entrar com nome + matrícula <span aria-hidden>→</span>
              </p>
            </button>
          </div>

          <p className="mt-6 text-center text-[11px] uppercase tracking-[0.3em] text-slate-600">Orion v2.0 · Gestão Multi-Empresa</p>
        </motion.div>
      </div>
    );
  }

  // ------------------------------------------------------------------
  // PASSO 2 — Formulário de autenticação do cargo escolhido
  // ------------------------------------------------------------------
  const labelUsuario = cargo === "colaborador" ? "Primeiro Nome" : modo === "signin" ? "E-mail" : "E-mail";
  const placeholderUsuario = cargo === "colaborador" ? "ex: clodoaldo" : modo === "signin" ? "voce@empresa.com" : "voce@empresa.com";

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-slate-950 via-[#0a1628] to-slate-900 p-4">
      <div className="pointer-events-none absolute inset-0 opacity-20"><div className="h-full w-full" style={{ backgroundImage: "radial-gradient(circle at 1px 1px, rgba(99,102,241,0.3) 1px, transparent 0)", backgroundSize: "40px 40px" }} /></div>
      <div className="pointer-events-none absolute left-1/4 top-1/4 h-96 w-96 rounded-full bg-blue-600/10 blur-[120px]" />
      <div className="pointer-events-none absolute bottom-1/4 right-1/4 h-96 w-96 rounded-full bg-indigo-600/10 blur-[120px]" />

      <motion.div initial={{ opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.5 }} className="relative z-10 w-full max-w-md">
        <div className="mb-8 text-center">
          <img
            src="/assets/images/orion_logo.png"
            alt="ORION Logo"
            className="mx-auto h-20 w-auto drop-shadow-[0_0_20px_rgba(0,255,255,0.2)]"
          />
          {modo === "signin" ? (
            <>
              <h1 className="mt-4 font-display text-2xl text-white sm:text-3xl">
                {cargo === "gestor" ? "Acesso do Gestor" : "Acesso do Colaborador"}
              </h1>
              <p className="mt-1 text-sm text-slate-400 dark:text-slate-500">
                {cargo === "gestor"
                  ? "Entre com o e-mail da organização criada pelo gestor."
                  : "Entre com a credencial criada pelo gestor: primeiro nome + matrícula."}
              </p>
            </>
          ) : (
            <>
              <h1 className="mt-4 font-display text-2xl text-white sm:text-3xl">ORION — Gestão Multi-Empresa e Performance</h1>
              <p className="mt-1 text-sm text-slate-400 dark:text-slate-500">
                {modo === "signup" && "Crie sua conta com o e-mail cadastrado pelo gestor"}
                {modo === "recover" && "Recupere o acesso à sua conta"}
              </p>
            </>
          )}
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/5 p-8 shadow-2xl backdrop-blur-xl">
          {modo === "signin" && (
            <button
              type="button"
              onClick={() => { setCargo(null); setMsg(null); }}
              className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 transition hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Trocar cargo
            </button>
          )}

          {modo === "signin" && cargo === "gestor" && (
            <button
              type="button"
              onClick={async () => { setBusy(true); try { await loginGoogle(); } finally { setBusy(false); } }}
              disabled={busy || carregando}
              className="mb-4 flex w-full items-center justify-center gap-3 rounded-lg border border-white/10 bg-white px-4 py-3 text-sm font-semibold text-slate-800 shadow transition hover:bg-slate-50 disabled:opacity-50"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
              Continuar com Google
            </button>
          )}

          {modo === "signin" && cargo === "gestor" && (
            <div className="my-4 flex items-center gap-3">
              <div className="h-px flex-1 bg-white/10" /><span className="text-xs text-slate-500">ou</span><div className="h-px flex-1 bg-white/10" />
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {modo === "signup" && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">Nome</label>
                <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Seu nome" className="w-full rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-slate-500 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20" />
              </div>
            )}
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {modo === "signin" ? labelUsuario : "E-mail"}
              </label>
              <input type={modo === "signin" ? "text" : "email"} required value={email} onChange={(e) => setEmail(e.target.value)}
                placeholder={modo === "signin" ? placeholderUsuario : "voce@empresa.com"}
                className="w-full rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-slate-500 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20" />
              {modo === "signin" && cargo === "colaborador" && (
                <p className="mt-1.5 text-[10px] text-slate-500">
                  💡 Digite seu <strong>primeiro nome</strong> (ex: elielton) e na senha a sua <strong>matrícula</strong>.
                </p>
              )}
            </div>
            {modo !== "recover" && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">Senha</label>
                <input type="password" required minLength={modo === "signup" ? 8 : 1} value={senha} onChange={(e) => setSenha(e.target.value)} placeholder={modo === "signin" ? (cargo === "colaborador" ? "sua matrícula" : "sua senha") : "••••••••"} className="w-full rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-slate-500 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20" />
                {modo === "signup" && (
                  <div className="mt-2 space-y-1">
                    <p className="text-[10px] font-semibold uppercase text-slate-500">A senha deve ter:</p>
                    <ul className="space-y-0.5 text-[10px] text-slate-400 dark:text-slate-500">
                      <li className={senha.length >= 8 ? "text-emerald-400" : ""}>✓ Mínimo 8 caracteres</li>
                      <li className={/[A-Z]/.test(senha) ? "text-emerald-400" : ""}>✓ 1 letra maiúscula</li>
                      <li className={/[0-9]/.test(senha) ? "text-emerald-400" : ""}>✓ 1 número</li>
                      <li className={/[!@#$%^&*(),.?":{}|<>]/.test(senha) ? "text-emerald-400" : ""}>✓ 1 caractere especial</li>
                    </ul>
                  </div>
                )}
              </div>
            )}

            {(erro || msg) && (
              <div className={`rounded-lg border px-4 py-2.5 text-sm ${erro ? "border-red-500/30 bg-red-500/10 text-red-400" : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"}`}>
                {erro || msg}
              </div>
            )}

            <button type="submit" disabled={busy || carregando} className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50">
              {busy ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" /> :
                modo === "signin" ? "Entrar" : modo === "signup" ? "Criar conta" : "Enviar link de recuperação"}
            </button>
          </form>

          <div className="mt-6 flex flex-col items-center gap-2 text-xs text-slate-400 dark:text-slate-500">
            {modo === "signin" && (<>
              <button onClick={() => setModo("recover")} className="hover:text-white">Esqueci minha senha</button>
              <span>Ainda não tem conta? <button onClick={() => setModo("signup")} className="font-semibold text-blue-400 hover:text-blue-300">Cadastre-se</button></span>
            </>)}
            {modo === "signup" && (<span>Já tem conta? <button onClick={() => setModo("signin")} className="font-semibold text-blue-400 hover:text-blue-300">Entrar</button></span>)}
            {modo === "recover" && (<button onClick={() => setModo("signin")} className="hover:text-white">Voltar ao login</button>)}
          </div>
        </div>

        <p className="mt-6 text-center text-[11px] uppercase tracking-[0.3em] text-slate-600">Orion v2.0 · Gestão Multi-Empresa</p>
      </motion.div>
    </div>
  );
}

// Melhoria 9: validação de senha forte no cadastro
function validarSenhaForte(senha: string): string | null {
  if (senha.length < 8) return "A senha deve ter no mínimo 8 caracteres.";
  if (!/[A-Z]/.test(senha)) return "A senha deve ter pelo menos 1 letra maiúscula.";
  if (!/[a-z]/.test(senha)) return "A senha deve ter pelo menos 1 letra minúscula.";
  if (!/[0-9]/.test(senha)) return "A senha deve ter pelo menos 1 número.";
  if (!/[!@#$%^&*(),.?":{}|<>]/.test(senha)) return "A senha deve ter pelo menos 1 caractere especial (!@#$%&*).";
  return null;
}
