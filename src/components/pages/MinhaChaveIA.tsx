import { useState, useEffect } from "react";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { useServerFn } from "@tanstack/react-start";
import {
  obterMinhaConfigIA,
  salvarMinhaConfigIA,
  validarMinhaChaveIA,
  removerMinhaConfigIA,
} from "@/lib/ia-user.functions";
import { KeyRound, ExternalLink, CheckCircle2, XCircle, Loader2, Trash2, Eye, EyeOff, Sparkles } from "lucide-react";

// =====================================================================
// ORION · Aba "Configurações de IA" (Minha chave)
// Cada usuário usa a PRÓPRIA chave gratuita do Google AI Studio. Este
// painel traz o tutorial passo a passo com link direto para criar a
// chave, validação em tempo real e o estado atual (chave mascarada).
// =====================================================================

type Config = {
  temChave: boolean;
  chaveMascarada: string;
  provider: string;
  model: string;
  atualizadoEm: string | null;
  fallbackGlobal: { provider: string; model: string; status: string } | null;
  linkAiStudio: string;
};

const PASSOS = [
  {
    t: "Abra o Google AI Studio",
    d: "Acesse aistudio.google.com/apikey com sua conta Google (Gmail). É grátis — não precisa de cartão de crédito.",
    link: "https://aistudio.google.com/apikey",
    linkLabel: "Abrir Google AI Studio →",
  },
  {
    t: "Clique em “Create API key”",
    d: "Na tela API keys, clique no botão azul Create API key (Criar chave de API).",
  },
  {
    t: "Escolha “Create API key in new project”",
    d: "Se aparecer uma lista de projetos do Google Cloud, escolha a primeira opção: criar em um projeto novo. A chave começa com “AIza…” ou “AQ.…”. Copie imediatamente.",
  },
  {
    t: "Cole a chave aqui embaixo",
    d: "Volte ao Orion, cole a chave completa no campo “Minha chave” e clique em Validar e Salvar.",
  },
  {
    t: "Pronto — IA liberada",
    d: "O assistente IA do chat e a leitura de fotos da planilha passam a usar a SUA chave, com cota gratuita própria (não divide com ninguém).",
  },
];

export default function MinhaChaveIA() {
  const fnObter = useServerFn(obterMinhaConfigIA);
  const fnSalvar = useServerFn(salvarMinhaConfigIA);
  const fnValidar = useServerFn(validarMinhaChaveIA);
  const fnRemover = useServerFn(removerMinhaConfigIA);

  const [cfg, setCfg] = useState<Config | null>(null);
  const [chave, setChave] = useState("");
  const [show, setShow] = useState(false);
  const [validando, setValidando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [removendo, setRemovendo] = useState(false);
  const [validacao, setValidacao] = useState<{ ok: boolean; msg: string } | null>(null);
  const [carregando, setCarregando] = useState(true);

  const reload = async () => {
    try {
      const c = (await fnObter()) as unknown as Config;
      setCfg(c);
    } catch (e: any) {
      toast.error(e?.message || "Erro ao carregar sua configuração de IA");
    } finally {
      setCarregando(false);
    }
  };

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function validarESalvar() {
    const k = chave.trim();
    if (!k) return toast.error("Cole sua chave do Google AI Studio primeiro.");
    if (k.startsWith("•")) return toast.error("Esse campo está mascarado — cole a chave completa.");
    setValidando(true);
    setValidacao(null);
    try {
      const r = (await fnValidar({ data: { api_key: k } })) as any;
      if (r?.ok) {
        setValidacao({ ok: true, msg: r.mensagem || "Chave válida." });
        setSalvando(true);
        try {
          await fnSalvar({ data: { api_key: k, model: r.model } });
          toast.success("Chave salva! Sua IA própria está ativa.");
          setChave("");
          await reload();
        } catch (e: any) {
          toast.error(e?.message || "Erro ao salvar a chave");
        } finally {
          setSalvando(false);
        }
      } else {
        setValidacao({ ok: false, msg: r?.erro || "Chave inválida — confira se copiou completa." });
      }
    } catch (e: any) {
      setValidacao({ ok: false, msg: e?.message || "Falha ao validar." });
    } finally {
      setValidando(false);
    }
  }

  async function remover() {
    if (!confirm("Remover sua chave de IA? O assistente voltará a usar a configuração da plataforma (se existir).")) return;
    setRemovendo(true);
    try {
      await fnRemover();
      toast.success("Chave removida.");
      await reload();
    } catch (e: any) {
      toast.error(e?.message || "Erro ao remover");
    } finally {
      setRemovendo(false);
    }
  }

  if (carregando) {
    return (
      <div className="flex items-center justify-center py-10">
        <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-500/30">
          <Sparkles className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-base font-bold text-slate-800 dark:text-white">Configurações de IA — Minha chave</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Use o assistente IA (chat + leitura de fotos da planilha) com a <b>sua própria chave gratuita</b> do Google AI Studio.
            Sua cota é individual — não divide com ninguém.
          </p>
        </div>
      </div>

      {/* Estado atual */}
      <div
        className={`rounded-xl border p-4 ${
          cfg?.temChave
            ? "border-emerald-200 bg-emerald-50/60 dark:border-emerald-800 dark:bg-emerald-950/20"
            : "border-amber-200 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-950/20"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <KeyRound className={`h-4 w-4 ${cfg?.temChave ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}`} />
            <p className="text-sm font-bold text-slate-800 dark:text-white">
              {cfg?.temChave ? "Chave própria ATIVA" : "Nenhuma chave pessoal configurada"}
            </p>
          </div>
          {cfg?.temChave && (
            <span className="rounded-full bg-emerald-600 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
              {cfg.model}
            </span>
          )}
        </div>
        {cfg?.temChave ? (
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
            Chave: <code className="rounded bg-white px-1.5 py-0.5 font-mono dark:bg-slate-900">{cfg.chaveMascarada}</code>
            {cfg.atualizadoEm && (
              <> · atualizada em {new Date(cfg.atualizadoEm).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</>
            )}
          </p>
        ) : (
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
            {cfg?.fallbackGlobal
              ? "Por enquanto o assistente usa a configuração global da plataforma. Crie sua chave gratuita abaixo para ter cota própria."
              : "Sem chave, o assistente IA fica indisponível. Crie a sua gratuita em 2 minutos — tutorial abaixo."}
          </p>
        )}
      </div>

      {/* Tutorial passo a passo */}
      <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 dark:border-blue-800 dark:bg-blue-950/20">
        <p className="mb-3 text-sm font-bold uppercase tracking-wider text-blue-800 dark:text-blue-300">
          📖 Tutorial — criar sua chave (2 min)
        </p>
        <ol className="space-y-3">
          {PASSOS.map((p, i) => (
            <li key={i} className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                {i + 1}
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-800 dark:text-white">{p.t}</p>
                <p className="text-xs text-slate-600 dark:text-slate-300">{p.d}</p>
                {p.link && (
                  <a
                    href={p.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow hover:bg-blue-500"
                  >
                    <ExternalLink className="h-3 w-3" /> {p.linkLabel}
                  </a>
                )}
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-3 rounded-lg bg-white/70 p-2.5 text-[11px] text-slate-500 dark:bg-slate-900/60 dark:text-slate-400">
          🔒 Sua chave fica guardada apenas na sua conta Orion e é usada só para você. Nunca compartilhe a chave em grupos ou prints.
        </p>
      </div>

      {/* Formulário */}
      <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
        <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Minha chave do Google AI Studio
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <input
              type={show ? "text" : "password"}
              value={chave}
              onChange={(e) => setChave(e.target.value)}
              placeholder="AIza… ou AQ.… (cole a chave completa)"
              autoComplete="off"
              spellCheck={false}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 pr-10 font-mono text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              tabIndex={-1}
              aria-label={show ? "Ocultar chave" : "Mostrar chave"}
            >
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <button
            onClick={validarESalvar}
            disabled={validando || salvando}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow hover:bg-blue-500 disabled:opacity-40"
          >
            {validando || salvando ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            {validando ? "Validando…" : salvando ? "Salvando…" : "Validar e Salvar"}
          </button>
        </div>

        {validacao && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className={`mt-3 flex items-start gap-2 rounded-lg p-3 text-xs font-semibold ${
              validacao.ok
                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300"
                : "bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-300"
            }`}
          >
            {validacao.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0" />}
            {validacao.msg}
          </motion.p>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <p className="text-[11px] text-slate-400">
            A chave é testada antes de salvar — só entra se o Google confirmar.
          </p>
          {cfg?.temChave && (
            <button
              onClick={remover}
              disabled={removendo}
              className="flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-40 dark:border-red-800 dark:hover:bg-red-950/30"
            >
              {removendo ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
              Remover minha chave
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
