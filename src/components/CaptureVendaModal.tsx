import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { extractVendasFromImage, type LinhaExtraida } from "../lib/vendas-ocr.functions";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { filialIdValida } from "@/lib/filial";

// =====================================================================
// ORION · Captura da planilha de vendas diária por FOTO (IA)
// Tire VÁRIAS fotos da planilha (uma por página), a IA extrai as linhas
// (data + categoria + valor + nº clientes), você revisa e salva — os
// lançamentos entram na tabela vendas_diarias igual ao lançamento manual.
// =====================================================================

interface Props {
  aberto: boolean;
  onClose: () => void;
  onSalvou?: () => void;
}

type Foto = { nome: string; dataUrl: string; status: "pendente" | "processando" | "ok" | "erro"; msg?: string };
type LinhaEdit = LinhaExtraida & { marcada: boolean };

const CATEGORIAS = [
  { id: "faturamento", label: "💰 Faturamento Geral" },
  { id: "marcas_exclusivas", label: "🏷️ Marcas Exclusivas" },
  { id: "genericos", label: "💊 Genéricos + Similares" },
  { id: "super_desconto", label: "🎯 Super Desconto" },
];

const MAX_FOTOS = 12;

async function fileToDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

export default function CaptureVendaModal({ aberto, onClose, onSalvou }: Props) {
  const { usuario } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [linhas, setLinhas] = useState<LinhaEdit[]>([]);
  const [processando, setProcessando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const extract = useServerFn(extractVendasFromImage);

  if (!aberto) return null;

  const marcadas = linhas.filter((l) => l.marcada);

  function adicionarArquivos(files: FileList | null) {
    if (!files || files.length === 0) return;
    const novas = Array.from(files).slice(0, MAX_FOTOS);
    Promise.all(
      novas.map(async (f) => ({
        nome: f.name,
        dataUrl: await fileToDataURL(f),
        status: "pendente" as const,
      })),
    )
      .then((fs) => {
        setFotos((prev) => [...prev, ...fs].slice(0, MAX_FOTOS));
        setErro("");
      })
      .catch(() => setErro("Não foi possível carregar uma das imagens."));
  }

  async function processarPendentes() {
    const pendentes = fotos.filter((f) => f.status === "pendente");
    if (pendentes.length === 0) return;
    setProcessando(true);
    setErro("");
    setFotos((prev) => prev.map((f) => (f.status === "pendente" ? { ...f, status: "processando" } : f)));
    const novasLinhas: LinhaEdit[] = [];
    const falhas: string[] = [];

    for (const f of pendentes) {
      try {
        const r = await extract({ data: { imageDataUrl: f.dataUrl } });
        if (r.erro && r.linhas.length === 0) {
          falhas.push(`${f.nome}: ${r.erro}`);
          setFotos((prev) => prev.map((x) => (x.dataUrl === f.dataUrl ? { ...x, status: "erro", msg: r.erro } : x)));
          continue;
        }
        novasLinhas.push(...r.linhas.map((l) => ({ ...l, marcada: true })));
        setFotos((prev) => prev.map((x) => (x.dataUrl === f.dataUrl ? { ...x, status: "ok", msg: `${r.linhas.length} linha(s)` } : x)));
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        falhas.push(`${f.nome}: ${msg}`);
        setFotos((prev) => prev.map((x) => (x.dataUrl === f.dataUrl ? { ...x, status: "erro", msg } : x)));
      }
    }

    if (novasLinhas.length > 0) {
      setLinhas((prev) => [...prev, ...novasLinhas]);
      toast.success(`${novasLinhas.length} linha(s) extraída(s) das fotos.`);
    }
    if (falhas.length > 0) setErro(falhas.join(" · "));
    setProcessando(false);
  }

  function editarLinha(idx: number, patch: Partial<LinhaEdit>) {
    setLinhas((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  }

  function removerLinha(idx: number) {
    setLinhas((prev) => prev.filter((_, i) => i !== idx));
  }

  function limparTudo() {
    setFotos([]);
    setLinhas([]);
    setErro("");
  }

  async function lancar() {
    if (!usuario) return setErro("Usuário não autenticado.");
    const selecionadas = linhas.filter((l) => l.marcada && /^\d{4}-\d{2}-\d{2}$/.test(l.data) && l.valor > 0);
    if (selecionadas.length === 0) return setErro("Marque ao menos uma linha válida (data + valor > 0).");
    if (selecionadas.length > 200) return setErro("Máximo de 200 lançamentos por vez.");

    setSalvando(true);
    setErro("");
    try {
      const filialId = await filialIdValida(usuario.filialId);
      if (!filialId) {
        setSalvando(false);
        return setErro("Nenhuma filial ativa encontrada para o seu usuário. Contate o gestor.");
      }

      const registros = selecionadas.map((l) => ({
        tenant_id: usuario.empresaId,
        user_id: usuario.id,
        filial_id: filialId,
        data: l.data,
        categoria: l.categoria,
        valor_venda: Number(l.valor) || 0,
        qtd_clientes: Math.max(0, Math.trunc(Number(l.qtdClientes) || 0)),
        observacao: "Importado por foto (IA)",
      }));

      const { error } = await supabase.from("vendas_diarias").insert(registros);
      if (error) throw new Error(error.message);

      toast.success(`✅ ${registros.length} lançamento(s) das fotos salvos!`);
      limparTudo();
      onSalvou?.();
      onClose();
    } catch (e: any) {
      setErro("Erro ao salvar: " + (e?.message || String(e)));
    } finally {
      setSalvando(false);
    }
  }

  const totalSelecionado = marcadas.reduce((s, l) => s + (Number(l.valor) || 0), 0);
  const clientesSelecionado = marcadas.reduce((s, l) => s + (Number(l.qtdClientes) || 0), 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[95vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-slate-900"
      >
        <div className="flex items-center justify-between border-b border-slate-200 p-4 dark:border-slate-700">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">Captura da Planilha Diária</p>
            <h3 className="font-display text-xl text-[var(--pm-navy)] dark:text-blue-300">📸 Lançar por Foto (IA)</h3>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">✕</button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          <div className="rounded-xl border-2 border-dashed border-blue-300 bg-blue-50/50 p-4 text-center dark:border-blue-800 dark:bg-blue-950/20">
            <p className="mb-3 text-sm text-slate-600 dark:text-slate-300">
              Tire <b>diversas fotos</b> da planilha de vendas diária (uma por página) — a IA extrai
              data, categoria, valor e nº de clientes. Revise e salve. O lançamento manual continua
              disponível normalmente.
            </p>
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              multiple
              capture="environment"
              className="hidden"
              onChange={(e) => {
                adicionarArquivos(e.target.files);
                e.target.value = "";
              }}
            />
            <div className="flex flex-wrap justify-center gap-2">
              <button
                onClick={() => inputRef.current?.click()}
                disabled={fotos.length >= MAX_FOTOS}
                className="rounded-lg bg-[var(--pm-navy)] px-5 py-2.5 text-sm font-bold text-white shadow hover:bg-blue-800 disabled:opacity-40 dark:bg-blue-600"
              >
                📷 Tirar / Adicionar fotos {fotos.length > 0 && `(${fotos.length}/${MAX_FOTOS})`}
              </button>
              <button
                onClick={processarPendentes}
                disabled={processando || !fotos.some((f) => f.status === "pendente")}
                className="rounded-lg border border-blue-300 px-4 py-2.5 text-sm font-bold text-blue-700 hover:bg-blue-50 disabled:opacity-40 dark:border-blue-700 dark:text-blue-300 dark:hover:bg-blue-900/30"
              >
                {processando ? "🤖 Lendo fotos…" : "🤖 Ler fotos com IA"}
              </button>
              {fotos.length > 0 && (
                <button
                  onClick={limparTudo}
                  className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Limpar tudo
                </button>
              )}
            </div>
          </div>

          {fotos.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {fotos.map((f, i) => (
                <div key={i} className="relative overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
                  <img src={f.dataUrl} alt={f.nome} className="h-20 w-24 object-cover" />
                  <span
                    className={`absolute bottom-0 left-0 right-0 px-1 text-center text-[9px] font-bold uppercase ${
                      f.status === "erro"
                        ? "bg-red-500 text-white"
                        : f.status === "processando"
                          ? "bg-amber-500 text-white"
                          : f.status === "ok"
                            ? "bg-emerald-600 text-white"
                            : "bg-slate-500 text-white"
                    }`}
                  >
                    {f.status === "processando" ? "lendo…" : f.status === "erro" ? "erro" : f.status === "ok" ? f.msg || "lido" : "aguardando"}
                  </span>
                  <button
                    onClick={() => setFotos((prev) => prev.filter((_, idx) => idx !== i))}
                    className="absolute right-0 top-0 rounded-bl-lg bg-black/60 p-0.5 text-xs text-white"
                    title="Remover foto"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}

          {processando && (
            <div className="rounded-lg bg-blue-50 p-3 text-center text-sm text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
              🤖 A IA está lendo as fotos — até ~1 minuto por foto.
            </div>
          )}

          {linhas.length > 0 && (
            <div className="space-y-3">
              <p className="text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Revisão das linhas ({marcadas.length} de {linhas.length} marcadas)
              </p>
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
                <table className="w-full min-w-[620px] text-xs">
                  <thead className="bg-slate-100 text-[10px] uppercase tracking-wider text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    <tr>
                      <th className="p-2 text-center">✓</th>
                      <th className="p-2 text-left">Data</th>
                      <th className="p-2 text-left">Categoria</th>
                      <th className="p-2 text-right">Valor (R$)</th>
                      <th className="p-2 text-right">Clientes</th>
                      <th className="p-2"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {linhas.map((l, i) => (
                      <tr key={i} className="border-t border-slate-100 dark:border-slate-800">
                        <td className="p-1.5 text-center">
                          <input type="checkbox" checked={l.marcada} onChange={(e) => editarLinha(i, { marcada: e.target.checked })} />
                        </td>
                        <td className="p-1.5">
                          <input type="date" value={l.data} onChange={(e) => editarLinha(i, { data: e.target.value })} className="w-full rounded bg-transparent px-1 py-0.5 text-xs" />
                        </td>
                        <td className="p-1.5">
                          <select value={l.categoria} onChange={(e) => editarLinha(i, { categoria: e.target.value })} className="w-full rounded bg-transparent px-1 py-0.5 text-xs">
                            {CATEGORIAS.map((c) => (
                              <option key={c.id} value={c.id}>{c.label}</option>
                            ))}
                          </select>
                        </td>
                        <td className="p-1.5">
                          <input inputMode="decimal" type="number" step="0.01" min="0" value={l.valor} onChange={(e) => editarLinha(i, { valor: Number(e.target.value) || 0 })} className="w-24 rounded bg-transparent px-1 py-0.5 text-right text-xs" />
                        </td>
                        <td className="p-1.5">
                          <input inputMode="numeric" type="number" min="0" value={l.qtdClientes} onChange={(e) => editarLinha(i, { qtdClientes: Math.max(0, Math.trunc(Number(e.target.value) || 0)) })} className="w-14 rounded bg-transparent px-1 py-0.5 text-right text-xs" />
                        </td>
                        <td className="p-1.5 text-center">
                          <button onClick={() => removerLinha(i)} className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600" title="Remover linha">🗑</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Selecionado: <b className="text-emerald-600">{totalSelecionado.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</b> · {clientesSelecionado} clientes
              </p>
            </div>
          )}

          {erro && <p className="rounded-lg bg-red-50 p-3 text-xs font-semibold text-red-700 dark:bg-red-900/30 dark:text-red-300">{erro}</p>}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-slate-200 p-4 dark:border-slate-700">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {marcadas.length > 0 && `${marcadas.length} lançamento(s) selecionado(s)`}
          </span>
          <div className="flex gap-2">
            <button onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800">Fechar</button>
            <button
              onClick={lancar}
              disabled={salvando || marcadas.length === 0}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-bold text-white shadow hover:bg-emerald-500 disabled:opacity-40"
            >
              {salvando ? "Salvando…" : `Lançar ${marcadas.length || ""} venda(s)`}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
