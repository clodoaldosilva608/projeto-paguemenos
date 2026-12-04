import { motion } from "framer-motion";
import { Users, Plus, Search, Edit, Trash2, X, Loader2 } from "lucide-react";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useFilial } from "@/contexts/FilialContext";
import { supabase } from "@/integrations/supabase/client";
import { filialIdValida, isUuid } from "@/lib/filial";

interface Equipe {
  id: string; nome: string; filialNome: string; supervisor: string;
  membros: string[]; ativo: boolean; criadoEm: string; filialId?: string;
}

export default function EquipesPage() {
  const { usuario } = useAuth();
  const { filialFiltro } = useFilial();
  const [equipes, setEquipes] = useState<Equipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [busca, setBusca] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editando, setEditando] = useState<Equipe | null>(null);

  const carregar = async () => {
    setLoading(true);
    try {
      // equipes do tenant (RLS) + membros via profiles.equipe_id
      const [{ data: rows }, { data: profiles }] = await Promise.all([
        (supabase as any).from("equipes").select("*").order("nome"),
        (supabase as any).from("profiles").select("id, nome, equipe_id"),
      ]);
      const porEquipe = new Map<string, string[]>();
      (profiles || []).forEach((p: any) => {
        if (p.equipe_id && p.nome) {
          porEquipe.set(p.equipe_id, [...(porEquipe.get(p.equipe_id) || []), p.nome]);
        }
      });
      const lista: Equipe[] = (rows || []).map((e: any) => ({
        id: e.id,
        nome: e.nome,
        filialNome: e.filial_id || "",
        supervisor: "",
        membros: porEquipe.get(e.id) || [],
        ativo: e.ativo ?? true,
        criadoEm: e.created_at || "",
        filialId: e.filial_id || undefined,
      }));
      // Filtrar por filial se selecionada (apenas UUID válido)
      const filtradas = isUuid(filialFiltro) ? lista.filter(e => !e.filialId || e.filialId === filialFiltro) : lista;
      setEquipes(filtradas);
    } catch (e: any) {
      toast.error("Erro ao carregar equipes: " + e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void carregar(); }, [filialFiltro]);

  const handleSalvar = async (eq: Equipe) => {
    const filialId = await filialIdValida(usuario?.filialId);
    if (!filialId) { toast.error("Nenhuma filial ativa encontrada para o seu usuário."); return; }
    const existe = equipes.find(e => e.id === eq.id);
    if (existe && isUuid(eq.id)) {
      const { error } = await (supabase as any).from("equipes").update({ nome: eq.nome, ativo: eq.ativo }).eq("id", eq.id);
      if (error) { toast.error("Erro ao atualizar equipe: " + error.message); return; }
    } else {
      const { data: created, error } = await (supabase as any)
        .from("equipes")
        .insert({ tenant_id: usuario?.empresaId, filial_id: filialId, nome: eq.nome, ativo: true })
        .select("*")
        .single();
      if (error) { toast.error("Erro ao criar equipe: " + error.message); return; }
      eq = { ...eq, id: created.id };
    }
    // Membros: melhor esforço — associar profiles pelo nome (equipe_id)
    try {
      if (eq.membros.length > 0) {
        const { data: profs } = await (supabase as any).from("profiles").select("id, nome").in("nome", eq.membros);
        for (const p of profs || []) {
          await (supabase as any).from("profiles").update({ equipe_id: eq.id } as any).eq("id", p.id);
        }
      }
    } catch { /* melhor esforço — RLS pode restringir */ }
    toast.success(existe ? "Equipe atualizada!" : "Equipe criada!");
    setShowForm(false); setEditando(null);
    void carregar();
  };

  const handleExcluir = async (id: string) => {
    if (!confirm("Excluir equipe?")) return;
    if (!isUuid(id)) { toast.error("Equipe inválida."); return; }
    const { error } = await (supabase as any).from("equipes").delete().eq("id", id);
    if (error) { toast.error("Erro ao excluir: " + error.message); return; }
    toast.success("Excluída");
    void carregar();
  };

  const filtradas = busca ? equipes.filter(e => e.nome.toLowerCase().includes(busca.toLowerCase())) : equipes;

  if (loading) return <div className="flex items-center justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-slate-400 dark:text-slate-500" /></div>;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400 dark:text-slate-500" />
          <input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar..." className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm" />
        </div>
        <button onClick={() => { setEditando(null); setShowForm(true); }} className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white"><Plus className="h-4 w-4" /> Criar Equipe</button>
      </div>

      {filtradas.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-12 text-center">
          <Users className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <p className="font-medium text-slate-600">Nenhuma equipe cadastrada</p>
          <p className="mt-1 text-sm text-slate-500">Clique em "Criar Equipe" para começar.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtradas.map(eq => (
            <div key={eq.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-800">{eq.nome}</h3>
                  <p className="text-xs text-slate-500">Supervisor: {eq.supervisor || "—"} · {eq.membros.length} membros</p>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => { setEditando(eq); setShowForm(true); }} className="rounded p-2 text-slate-400 dark:text-slate-500 hover:bg-blue-50 hover:text-blue-600"><Edit className="h-4 w-4" /></button>
                  <button onClick={() => handleExcluir(eq.id)} className="rounded p-2 text-slate-400 dark:text-slate-500 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
              {eq.membros.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {eq.membros.map(m => <span key={m} className="rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-700">{m}</span>)}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showForm && <EquipeForm equipe={editando} onClose={() => setShowForm(false)} onSalvar={handleSalvar} />}
    </motion.div>
  );
}

function EquipeForm({ equipe, onClose, onSalvar }: { equipe: Equipe | null; onClose: () => void; onSalvar: (e: Equipe) => void }) {
  const [nome, setNome] = useState(equipe?.nome || "");
  const [supervisor, setSupervisor] = useState(equipe?.supervisor || "");
  const [membros, setMembros] = useState<string[]>(equipe?.membros || []);
  const [novoMembro, setNovoMembro] = useState("");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between"><h3 className="text-lg font-semibold">{equipe ? "Editar" : "Nova"} equipe</h3><button onClick={onClose}><X className="h-5 w-5 text-slate-400 dark:text-slate-500" /></button></div>
        <form onSubmit={e => { e.preventDefault(); onSalvar({ id: equipe?.id || `eq-${Date.now()}`, nome, filialNome: "", supervisor, membros, ativo: true, criadoEm: equipe?.criadoEm || new Date().toISOString() }); }} className="space-y-3">
          <input value={nome} onChange={e => setNome(e.target.value)} placeholder="Nome *" required className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          <input value={supervisor} onChange={e => setSupervisor(e.target.value)} placeholder="Supervisor" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          <div>
            <label className="text-xs font-semibold uppercase text-slate-500">Membros ({membros.length})</label>
            <div className="flex gap-2"><input value={novoMembro} onChange={e => setNovoMembro(e.target.value)} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); if (novoMembro.trim()) { setMembros([...membros, novoMembro.trim()]); setNovoMembro(""); } } }} placeholder="Nome" className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm" /><button type="button" onClick={() => { if (novoMembro.trim()) { setMembros([...membros, novoMembro.trim()]); setNovoMembro(""); } }} className="rounded-lg bg-blue-600 px-3 py-2 text-sm text-white">+</button></div>
            <div className="mt-2 flex flex-wrap gap-2">{membros.map(m => <span key={m} className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-3 py-1 text-xs text-blue-700">{m}<button type="button" onClick={() => setMembros(membros.filter(x => x !== m))} className="text-blue-400">✕</button></span>)}</div>
          </div>
          <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-sm">Cancelar</button><button type="submit" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white">{equipe ? "Salvar" : "Criar"}</button></div>
        </form>
      </div>
    </div>
  );
}
