import { createContext, useContext, useState, useEffect, useCallback, useMemo, type ReactNode } from "react";
import { useAuth } from "./AuthContext";
import { isUuid } from "@/lib/filial";

interface FilialContextValue {
  /** "todas" ou ID da filial selecionada */
  filialSelecionada: string;
  /** Define a filial ativa (admin pode escolher "todas") */
  setFilialSelecionada: (id: string) => void;
  /** True quando "Todas as Filiais" está selecionado */
  isTodasFiliais: boolean;
  /** True se o usuário pode ver todas as filiais (apenas admin) */
  podeVerTodas: boolean;
  /** Retorna o filial_id para filtrar queries, ou undefined se "todas" */
  filialFiltro: string | undefined;
}

const FilialCtx = createContext<FilialContextValue | null>(null);

const STORAGE_KEY = "orion-filial-selecionada";

export function FilialProvider({ children }: { children: ReactNode }) {
  const { usuario } = useAuth();
  const podeVerTodas = usuario?.perfil === "admin";

  const [filialSelecionada, setFilialSelecionadaState] = useState<string>(() => {
    if (typeof window === "undefined") return "todas";
    // 🔒 Sanear: valor salvo deve ser "todas" ou um UUID de filial válido.
    // Códigos de loja ("7537") quebram queries uuid (invalid input syntax).
    const salvo = localStorage.getItem(STORAGE_KEY);
    return salvo === "todas" || isUuid(salvo) ? (salvo as string) : "todas";
  });

  // Se não for admin, forçar a filial do usuário (somente se for um UUID válido)
  useEffect(() => {
    const minhaFilial = usuario?.filialId;
    if (usuario && !podeVerTodas && minhaFilial && isUuid(minhaFilial)) {
      setFilialSelecionadaState(minhaFilial);
      localStorage.setItem(STORAGE_KEY, minhaFilial);
    }
    // Admin começa com "todas" se não houver seleção salva
    if (podeVerTodas && !localStorage.getItem(STORAGE_KEY)) {
      setFilialSelecionadaState("todas");
    }
  }, [podeVerTodas, usuario]);

  const setFilialSelecionada = useCallback((id: string) => {
    // 🔒 aceitar apenas "todas" ou UUID válido (filiais.id é uuid)
    if (id !== "todas" && !isUuid(id)) return;
    setFilialSelecionadaState(id);
    localStorage.setItem(STORAGE_KEY, id);
  }, []);

  // filialFiltro: undefined para "todas" (não filtrar), ou o ID da filial
  const filialFiltro = filialSelecionada === "todas" ? undefined : filialSelecionada;

  // 🔒 Fase 7.3 (2026-08-04): memoizar value para evitar re-render em cascata.
  const value = useMemo(
    () => ({
      filialSelecionada,
      setFilialSelecionada,
      isTodasFiliais: filialSelecionada === "todas",
      podeVerTodas,
      filialFiltro,
    }),
    [filialSelecionada, setFilialSelecionada, podeVerTodas, filialFiltro],
  );

  return <FilialCtx.Provider value={value}>{children}</FilialCtx.Provider>;
}

export function useFilial() {
  const ctx = useContext(FilialCtx);
  if (!ctx) {
    return {
      filialSelecionada: "todas",
      setFilialSelecionada: () => {},
      isTodasFiliais: true,
      podeVerTodas: false,
      filialFiltro: undefined as string | undefined,
    };
  }
  return ctx;
}
