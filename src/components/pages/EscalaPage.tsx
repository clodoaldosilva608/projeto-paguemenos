import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Clock, Sun, CloudSun, Moon, Users, CalendarClock, Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";

interface EscalaRow {
  id: string;
  turno: string;
  entrada: string | null;
  saida: string | null;
  matricula: string | null;
  periodo: string | null;
  user_id: string | null;
}
interface ProfileRow {
  id: string;
  full_name: string | null;
  cargo: string | null;
}

const TURNOS = [
  { v: "manha", l: "Manhã", Icon: Sun, cor: "text-amber-400" },
  { v: "intermediario", l: "Intermediário", Icon: CloudSun, cor: "text-sky-400" },
  { v: "fechamento", l: "Fechamento", Icon: Moon, cor: "text-indigo-400" },
];

function fmtHora(t: string | null): string {
  if (!t) return "—";
  return t.slice(0, 5); // "07:00:00" -> "07:00"
}

export default function EscalaPage() {
  const { usuario } = useAuth();
  const [escalas, setEscalas] = useState<EscalaRow[]>([]);
  const [nomes, setNomes] = useState<Map<string, ProfileRow>>(new Map());
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    (async () => {
      try {
        const { data, error } = await (supabase as any)
          .from("escalas")
          .select("id, turno, entrada, saida, matricula, periodo, user_id")
          .eq("ativo", true)
          .order("turno")
          .order("entrada");
        if (error) throw error;
        const rows = (data ?? []) as EscalaRow[];
        if (cancelado) return;
        setEscalas(rows);

        const userIds = [...new Set(rows.map((r) => r.user_id).filter((x): x is string => Boolean(x)))];
        if (userIds.length) {
          const { data: profs } = await (supabase as any)
            .from("profiles")
            .select("id, full_name, cargo")
            .in("id", userIds);
          if (cancelado) return;
          const m = new Map<string, ProfileRow>();
          ((profs ?? []) as ProfileRow[]).forEach((p) => m.set(p.id, p));
          setNomes(m);
        }
      } catch (e: unknown) {
        if (!cancelado) setErro(e instanceof Error ? e.message : String(e));
      } finally {
        if (!cancelado) setLoading(false);
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [usuario]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-slate-400">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (erro) {
    return (
      <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-6 text-red-300">
        Não foi possível carregar a escala: {erro}
      </div>
    );
  }

  if (escalas.length === 0) {
    return (
      <div className="rounded-xl border border-slate-700 bg-slate-800/50 p-8 text-center text-slate-400">
        <CalendarClock className="mx-auto mb-3 h-10 w-10 opacity-60" />
        <p className="font-semibold text-slate-200">Nenhuma escala cadastrada</p>
        <p className="mt-1 text-sm">Aguarde o gestor publicar a escala de turnos do período.</p>
      </div>
    );
  }

  const periodo = escalas[0]?.periodo ?? "—";
  const turnosAtivos = new Set(escalas.map((e) => e.turno));

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-100">Escala de Turnos</h1>
        <p className="mt-1 text-sm text-slate-400">
          Escala vigente — turno, horário e matrícula de cada colaborador.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-700 bg-slate-800/50 p-4 text-center">
          <p className="text-xs text-slate-400">Colaboradores</p>
          <p className="text-2xl font-bold text-sky-400">{escalas.length}</p>
        </div>
        <div className="rounded-xl border border-slate-700 bg-slate-800/50 p-4 text-center">
          <p className="text-xs text-slate-400">Turnos</p>
          <p className="text-2xl font-bold text-sky-400">{turnosAtivos.size}</p>
        </div>
        <div className="rounded-xl border border-slate-700 bg-slate-800/50 p-4 text-center">
          <p className="text-xs text-slate-400">Período</p>
          <p className="text-sm font-semibold text-sky-400">{periodo}</p>
        </div>
      </div>

      {TURNOS.map((t) => {
        const items = escalas.filter((e) => e.turno === t.v);
        if (items.length === 0) return null;
        return (
          <div key={t.v}>
            <div className="mb-2 flex items-center gap-2">
              <t.Icon className={`h-5 w-5 ${t.cor}`} />
              <h2 className="font-display text-lg font-semibold text-slate-100">Turno {t.l}</h2>
              <span className="rounded-full bg-slate-700 px-2 py-0.5 text-xs text-slate-300">{items.length}</span>
            </div>
            <ul className="space-y-2">
              {items.map((e) => {
                const p = e.user_id ? nomes.get(e.user_id) : undefined;
                const nome = p?.full_name ?? "—";
                const cargo = p?.cargo ?? "";
                return (
                  <li
                    key={e.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-800/50 p-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-500/15 text-sky-400">
                        <Users className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-100">{nome}</p>
                        <p className="truncate text-xs text-slate-400">
                          {cargo ? `${cargo} · ` : ""}mat {e.matricula ?? "—"}
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="flex items-center justify-end gap-1 font-semibold text-sky-400">
                        <Clock className="h-3.5 w-3.5" /> {fmtHora(e.entrada)}–{fmtHora(e.saida)}
                      </p>
                      <p className="text-xs text-slate-500">entrada–saída</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </motion.div>
  );
}
