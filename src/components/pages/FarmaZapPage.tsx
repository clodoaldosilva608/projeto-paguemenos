import { motion } from "framer-motion";
import {
  Zap,
  MessageCircle,
  Instagram,
  Facebook,
  Megaphone,
  Users,
  ShoppingBag,
  ExternalLink,
  ArrowRight,
  Sparkles,
  Globe,
  ShieldCheck,
} from "lucide-react";

/**
 * FarmaZap — Ambiente de Atendimento e Divulgação nas Redes Sociais.
 *
 * Página-portal dentro da plataforma Orion/projeto-Paguemenos: apresenta o
 * ambiente FarmaZap e dá acesso (aba dedicada no menu) ao app em farmazap.vercel.app.
 * Foco do ambiente:
 *  1. Atendimento ao cliente por meio das redes sociais (WhatsApp, Instagram, Facebook);
 *  2. Divulgação de produtos nas redes sociais (posts, stories, promoções).
 */

const FARMAZAP_URL = "https://farmazap.vercel.app";

const PILARES = [
  {
    icone: MessageCircle,
    titulo: "Atendimento ao Cliente",
    cor: "emerald",
    desc: "Responda clientes pelo WhatsApp, Instagram e Facebook direto do ambiente FarmaZap — histórico do cliente, respostas rápidas e follow-up de cada conversa.",
    canais: [
      { nome: "WhatsApp", icone: MessageCircle, cor: "text-emerald-600 bg-emerald-50 border-emerald-200" },
      { nome: "Instagram Direct", icone: Instagram, cor: "text-pink-600 bg-pink-50 border-pink-200" },
      { nome: "Facebook Messenger", icone: Facebook, cor: "text-blue-600 bg-blue-50 border-blue-200" },
    ],
  },
  {
    icone: Megaphone,
    titulo: "Divulgação de Produtos",
    cor: "blue",
    desc: "Divulgue produtos e ofertas da farmácia nas redes sociais: posts prontos, promoções da semana e chamadas para os clientes da filial.",
    canais: [
      { nome: "Promoções da semana", icone: ShoppingBag, cor: "text-amber-600 bg-amber-50 border-amber-200" },
      { nome: "Posts e stories", icone: Instagram, cor: "text-pink-600 bg-pink-50 border-pink-200" },
      { nome: "Ofertas para clientes", icone: Users, cor: "text-indigo-600 bg-indigo-50 border-indigo-200" },
    ],
  },
] as const;

const RECURSOS = [
  {
    icone: MessageCircle,
    titulo: "Central de mensagens",
    desc: "Conversas dos clientes organizadas com fila de atendimento e respostas rápidas.",
  },
  {
    icone: Instagram,
    titulo: "Redes sociais",
    desc: "Conteúdo e interações do Instagram e Facebook da farmácia em um só lugar.",
  },
  {
    icone: ShoppingBag,
    titulo: "Promoções",
    desc: "Cadastre e divulgue ofertas da loja para movimentar o atendimento.",
  },
  {
    icone: Users,
    titulo: "Clientes (CRM)",
    desc: "Ficha de cada cliente com histórico de compras e de conversas nas redes.",
  },
] as const;

export function FarmaZapPage() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      {/* HERO — identidade do ambiente */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0a1628] via-[#0d2847] to-[#006c49]/60 p-6 shadow-xl sm:p-8">
        <div
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, rgba(125,211,252,0.35) 1px, transparent 0)",
            backgroundSize: "28px 28px",
          }}
        />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-emerald-300">
              <Zap className="h-3.5 w-3.5" /> Ambiente conectado
            </div>
            <h2 className="font-display text-2xl font-black text-white sm:text-3xl">
              FarmaZap — Atendimento e Divulgação nas Redes Sociais
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Ambiente da farmácia focado em <strong className="text-white">atender clientes</strong> pelo
              WhatsApp, Instagram e Facebook e em <strong className="text-white">divulgar produtos</strong> e
              promoções nas redes sociais. Acesse com as credenciais criadas pelo gestor.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <a
                href={FARMAZAP_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-600/30 transition hover:from-emerald-400 hover:to-emerald-500"
              >
                <Zap className="h-4 w-4" /> Abrir Ambiente FarmaZap
                <ExternalLink className="h-3.5 w-3.5 opacity-80" />
              </a>
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                Mesma credencial da plataforma
              </span>
            </div>
          </div>
          <div className="hidden shrink-0 sm:block">
            <div className="relative flex h-28 w-28 items-center justify-center rounded-3xl border border-white/15 bg-white/5 shadow-inner backdrop-blur">
              <Zap className="h-14 w-14 text-emerald-400 drop-shadow-[0_0_18px_rgba(52,211,153,0.55)]" />
              <span className="absolute -bottom-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg">
                <Globe className="h-4 w-4" />
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* PILARES DO AMBIENTE */}
      <div className="grid gap-4 lg:grid-cols-2">
        {PILARES.map((p, i) => (
          <motion.div
            key={p.titulo}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08 * i }}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex items-start gap-3">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                  p.cor === "emerald"
                    ? "bg-emerald-50 text-emerald-600"
                    : "bg-blue-50 text-blue-600"
                }`}
              >
                <p.icone className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-800">{p.titulo}</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-500">{p.desc}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {p.canais.map((c) => (
                <span
                  key={c.nome}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${c.cor}`}
                >
                  <c.icone className="h-3.5 w-3.5" /> {c.nome}
                </span>
              ))}
            </div>
          </motion.div>
        ))}
      </div>

      {/* RECURSOS DISPONÍVEIS NO AMBIENTE */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-blue-600" />
          <h3 className="text-base font-bold text-slate-800">
            O que você encontra dentro do FarmaZap
          </h3>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {RECURSOS.map((r, i) => (
            <motion.div
              key={r.titulo}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 * i }}
              className="rounded-lg border border-slate-100 bg-slate-50 p-4 transition hover:border-blue-200 hover:bg-blue-50/40"
            >
              <r.icone className="mb-2 h-5 w-5 text-blue-600" />
              <p className="text-sm font-bold text-slate-700">{r.titulo}</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">{r.desc}</p>
            </motion.div>
          ))}
        </div>
        <a
          href={FARMAZAP_URL}
          target="_blank"
          rel="noreferrer"
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-600 transition hover:text-emerald-500"
        >
          Ir para o ambiente FarmaZap <ArrowRight className="h-4 w-4" />
        </a>
      </div>

      {/* COMO ACESSAR */}
      <div className="rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-5 text-center">
        <p className="text-sm text-slate-500">
          <strong className="text-slate-700">Como acessar:</strong> o gestor cria a organização e as
          credenciais de cada colaborador. Ao abrir o FarmaZap, faça login com a credencial que você
          recebeu — a mesma usada nesta plataforma (e-mail + senha, ou primeiro nome + matrícula).
        </p>
      </div>
    </motion.div>
  );
}

export default FarmaZapPage;
