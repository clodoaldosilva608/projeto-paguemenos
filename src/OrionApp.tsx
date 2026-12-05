import { useState, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useNavigate } from "@tanstack/react-router";
import { useAuth } from "./contexts/AuthContext";
import OrionNavBar from "./components/OrionNavBar";
import {
  NavbarBottomDock,
  NavbarSidebarFloat,
  NavbarTopMinimal,
} from "./components/navbars/NavbarVariants";
import {
  NavBottomFlutuante, NavFABInteligente, NavPerfilDinamico,
  NavDockAnimado, NavMorphing, NavQuickActions, NavInteligente,
} from "./components/navbars/NavVariants";
import Topbar from "./components/Topbar";
import QuickAccessLauncher from "./components/QuickAccessLauncher";
import IAAssistantFAB from "./components/IAAssistantFAB";
import { AdminTour } from "./components/tour/AdminTour";
import { DashboardFuncionarioPage } from "./components/pages/DashboardFuncionarioPage";
import { CurriculoPage } from "./components/pages/CurriculoPage";
import { DocumentosPage } from "./components/pages/DocumentosPage";
import PlanilhaInternaPage from "./components/planilha/PlanilhaInternaPage";
import { TourFAB } from "./components/tour/AdminTour";
import TrialBanner from "./components/TrialBanner";
import NotificacoesGerente from "./components/NotificacoesGerente";
import AtualizarCredencialBanner from "./components/AtualizarCredencialBanner";
import { FilialProvider } from "./contexts/FilialContext";
import FilialSeletorGlobal from "./components/FilialSeletorGlobal";
import { useAutoSync } from "./hooks/useAutoSync";

import type { Pagina } from "./components/Sidebar";
import DashboardView from "./components/DashboardView";
import GoalsView from "./components/GoalsView";
import RankingView from "./components/RankingView";
import ReportsView from "./components/ReportsView";
import CampanhasPage from "./components/pages/CampanhasPage";
import GamificacaoPage from "./components/pages/GamificacaoPage";
import EquipesPage from "./components/pages/EquipesPage";
import FiliaisPage from "./components/pages/FiliaisPage";
import EscalaPage from "./components/pages/EscalaPage";
import AdminPage from "./components/pages/AdminPage";
import ConfiguracoesPage from "./components/pages/ConfiguracoesPage";
import AuditoriaPage from "./components/pages/AuditoriaPage";
import IAPage from "./components/pages/IAPage";
import IAConfigPage from "./components/pages/IAConfigPage";
import KanbanPage from "./components/pages/KanbanPage";
import DashboardAdminPage from "./components/pages/DashboardAdminPage";
import FuncionariosPage from "./components/pages/FuncionariosPage";
import MinhasMetasPage from "./components/pages/MinhasMetasPage";
import RelatorioVendasPage from "./components/pages/RelatorioVendasPage";
import FarmaZapPage from "./components/pages/FarmaZapPage";

export default function OrionApp() {
  const { autenticado, usuario, carregando, estaImpersonando, impersonarVendedor, voltarParaAdmin } = useAuth();
  const navigate = useNavigate();
  useAutoSync(120_000); // sincroniza com Google Sheets a cada 2min

  const [tourAberto, setTourAberto] = useState(false);
  const [pagina, setPagina] = useState<Pagina>(() => {
    if (typeof window === "undefined") return "dashboard";
    return (window.localStorage.getItem("orion-page") as Pagina) || "dashboard";
  });

  // Handler para o botão "Acessar como" no DashboardAdminPage
  const handleImpersonate = async (userId: string, nome: string) => {
    try {
      await impersonarVendedor(userId, nome);
      setPagina("dashboard");
    } catch (e: any) {
      console.error("[impersonate] erro:", e.message);
    }
  };

  // Handler para o botão "Voltar" (sair do modo impersonate)
  const handleVoltarAdmin = () => {
    voltarParaAdmin();
    setPagina("dashboard");
  };

  useEffect(() => {
    if (!carregando && !autenticado) navigate({ to: "/auth", search: { mode: "signin", cargo: undefined } });
  }, [autenticado, carregando, navigate]);

  // Onboarding guard: se ainda não completou, envia para /welcome
  useEffect(() => {
    if (autenticado && usuario && usuario.onboardingCompleto === false) {
      navigate({ to: "/welcome" });
    }
  }, [autenticado, usuario, navigate]);

  // Melhoria 12: modal de boas-vindas no primeiro login (uma vez por usuário)
  const [mostrarBoasVindas, setMostrarBoasVindas] = useState(false);
  useEffect(() => {
    if (!autenticado || !usuario) return;
    try {
      const visto = window.localStorage.getItem(`orion-boas-vindas-${usuario.id}`);
      if (!visto) {
        const t = setTimeout(() => {
          setMostrarBoasVindas(true);
          window.localStorage.setItem(`orion-boas-vindas-${usuario.id}`, "true");
        }, 2000);
        return () => clearTimeout(t);
      }
    } catch {}
  }, [autenticado, usuario]);

  useEffect(() => {
    if (typeof window !== "undefined") window.localStorage.setItem("orion-page", pagina);
    // Item 8: fechar modais ao trocar de página
    setMostrarBoasVindas(false);
    if (pagina !== "tour") setTourAberto(false);
  }, [pagina]);
  useEffect(() => {
    if (pagina === "tour") {
      const t = setTimeout(() => setTourAberto(true), 300);
      return () => clearTimeout(t);
    }
  }, [pagina]);

  if (carregando)
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-300">
        <div className="font-display text-2xl">Orion</div>
      </div>
    );
  if (!autenticado) return null;

  const paginasVendedor: Pagina[] = [
    "dashboard",
    "minhas-metas",
    "ranking",
    "relatorios",
    "relatorio-vendas",
    "gamificacao",
    "ia",
    "dashboard-funcionario",
    "curriculo",
    "campanhas",
    "documentos",
    "farmazap",
    "escala",
    "configuracoes",
  ];
  const paginaEfetiva: Pagina =
    usuario?.perfil === "vendedor" && !paginasVendedor.includes(pagina) ? "dashboard" : pagina;

  const renderPagina = () => {
    // Nota: quando admin/gerente está impersonando um vendedor, usuario.perfil
    // passa a ser "vendedor", então o switch abaixo já renderiza as páginas
    // do vendedor naturalmente (DashboardView, MinhasMetasPage, RankingView, etc.)
    // O banner amarelo + botão "Voltar" continuam visíveis no topo.
    switch (paginaEfetiva) {
      case "dashboard":
        // Admin/gerente vê painel da equipe; vendedor vê dashboard próprio
        return usuario?.perfil === "admin" || usuario?.perfil === "gerente"
          ? <DashboardAdminPage onImpersonate={handleImpersonate} />
          : <DashboardView />;
      case "metas":
      case "colaboradores":
        return <GoalsView />;
      case "minhas-metas":
        return <MinhasMetasPage />;
      case "ranking":
        return <RankingView />;
      case "relatorios":
        return <ReportsView />;
      case "relatorio-vendas":
        return <RelatorioVendasPage />;
      case "campanhas":
        return <CampanhasPage />;
      case "gamificacao":
        return <GamificacaoPage />;
      case "equipes":
        return <EquipesPage />;
      case "filiais":
        return <FiliaisPage />;
      case "escala":
        return <EscalaPage />;
      case "usuarios":
        return <AdminPage />;
      case "configuracoes":
        return <ConfiguracoesPage />;
      case "auditoria":
        return <AuditoriaPage />;
      case "ia":
        return <IAPage />;
      case "ia-config":
        return <IAConfigPage />;
      case "kanban":
        return <KanbanPage />;
      case "dashboard-funcionario":
        return <DashboardFuncionarioPage />;
      case "curriculo":
        return <CurriculoPage />;
      case "documentos":
        return <DocumentosPage />;
      case "planilha-interna":
        return (
          <div className="flex min-h-[400px] items-center justify-center bg-[#0a1f3d]">
            <a href="/planilha-interna" className="rounded-lg bg-sky-600 px-6 py-3 text-sm font-bold text-white hover:bg-sky-500">Abrir Planilha Interna →</a>
          </div>
        );
      case "farmazap":
        return <FarmaZapPage />;
      case "funcionarios":
        return <FuncionariosPage />;
      default:
        return <DashboardView />;
    }
  };

  const variant = usuario?.navbarVariant || "pill";
  const renderNavbar = () => {
    switch (variant) {
      case "bottom-dock":
        return <NavbarBottomDock paginaAtual={paginaEfetiva} onNavegar={setPagina} />;
      case "sidebar-float":
        return <NavbarSidebarFloat paginaAtual={paginaEfetiva} onNavegar={setPagina} />;
      case "top-minimal":
        return <NavbarTopMinimal paginaAtual={paginaEfetiva} onNavegar={setPagina} />;
      case "nav-bottom-flutuante":
        return <NavBottomFlutuante paginaAtual={paginaEfetiva} onNavegar={setPagina} />;
      case "nav-fab-inteligente":
        return <NavFABInteligente paginaAtual={paginaEfetiva} onNavegar={setPagina} />;
      case "nav-perfil-dinamico":
        return <NavPerfilDinamico paginaAtual={paginaEfetiva} onNavegar={setPagina} />;
      case "nav-dock-animado":
        return <NavDockAnimado paginaAtual={paginaEfetiva} onNavegar={setPagina} />;
      case "nav-morphing":
        return <NavMorphing paginaAtual={paginaEfetiva} onNavegar={setPagina} />;
      case "nav-quick-actions":
        return <NavQuickActions paginaAtual={paginaEfetiva} onNavegar={setPagina} />;
      case "nav-inteligente":
        return <NavInteligente paginaAtual={paginaEfetiva} onNavegar={setPagina} />;
      default:
        return <OrionNavBar paginaAtual={paginaEfetiva} onNavegar={setPagina} />;
    }
  };

  const bottomPadding = variant === "top-minimal" ? "pb-12" : "pb-36";
  const leftPadding = variant === "sidebar-float" ? "md:pl-20" : "";

  return (
    <FilialProvider>
    <div
      className={`min-h-screen bg-[var(--pm-paper)] text-gray-900 dark:bg-slate-950 dark:text-gray-100 ${leftPadding}`}
    >
      <main className={`paper-grid mx-auto max-w-7xl px-4 ${bottomPadding} pt-6 sm:px-8 sm:pt-8`}>
        {variant === "top-minimal" && renderNavbar()}

        {/* SELETOR DE FILIAL GLOBAL (apenas admin/gerente) */}
        {(usuario?.perfil === "admin" || usuario?.perfil === "gerente") && (
          <div className="mb-3 flex justify-end">
            <FilialSeletorGlobal />
          </div>
        )}

        {/* BANNER: atualizar credencial padrão (senha == matrícula) */}
        <AtualizarCredencialBanner />

        {/* BANNER IMPERSONATE — admin/gerente acessando como vendedor */}
        {estaImpersonando && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 shadow-sm dark:border-amber-700 dark:bg-amber-950/40">
            <div className="flex items-center gap-2 text-amber-800 dark:text-amber-200">
              <span className="text-xl">🎭</span>
              <div>
                <p className="text-sm font-bold">Modo visualização — acessando como <strong>{usuario?.nome}</strong></p>
                <p className="text-xs text-amber-700 dark:text-amber-300">
                  Você está vendo o dashboard do vendedor. Todas as ações são registradas em auditoria.
                </p>
              </div>
            </div>
            <button
              onClick={handleVoltarAdmin}
              className="flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-500"
            >
              ← Voltar ao painel admin
            </button>
          </div>
        )}

        <div className="orion-no-print">
          <Topbar pagina={paginaEfetiva} onAbrirMenu={() => {}} />
        </div>
        <div className="orion-no-print"><TrialBanner /></div>
        <div className="orion-no-print"><NotificacoesGerente /></div>
        {paginaEfetiva === "dashboard" && (
          <div className="mb-4">
            <QuickAccessLauncher />
          </div>
        )}
        <AnimatePresence mode="wait">
          <motion.div
            key={paginaEfetiva}
            initial={{ opacity: 0, clipPath: "polygon(0 0, 100% 0, 100% 100%, 0% 100%)" }}
            animate={{ opacity: 1, clipPath: "polygon(0 0, 100% 0, 100% 100%, 0% 100%)", transition: { duration: 0.4, ease: [0.33, 1, 0.68, 1] } }}
            exit={{ opacity: 0, clipPath: "polygon(50% 0, 50% 0, 50% 100%, 50% 100%)", transition: { duration: 0.3, ease: [0.65, 0, 0.35, 1] } }}
          >
            {renderPagina()}
          </motion.div>
        </AnimatePresence>
      </main>
      <div className="orion-no-print"><IAAssistantFAB /></div>
      <div className="orion-no-print"><TourFAB onAbrirTour={() => setTourAberto(true)} /></div>
      <AdminTour
        aberto={tourAberto}
        onClose={() => {
          setTourAberto(false);
          setPagina("dashboard");
        }}
      />

      {/* Modal de boas-vindas no primeiro login */}
      <AnimatePresence>
        {mostrarBoasVindas && usuario && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMostrarBoasVindas(false)}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-slate-900"
            >
              <div className="bg-gradient-to-br from-blue-600 to-indigo-700 p-6 text-center text-white">
                <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-white/20 text-3xl">
                  👋
                </div>
                <h2 className="text-xl font-bold">Bem-vindo(a), {usuario.nome.split(" ")[0]}!</h2>
                <p className="mt-1 text-sm text-blue-200">
                  Sistema Orion · Gestão Multi-Empresa Pague Menos
                </p>
              </div>
              <div className="p-6 space-y-3">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Estamos felizes em ter você aqui! O Orion é sua plataforma para:
                </p>
                <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-200">
                  <li className="flex items-start gap-2">
                    <span className="text-blue-600">📊</span>
                    <span>Acompanhar metas e resultados diários</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-600">💰</span>
                    <span>Lançar suas vendas e ver ticket médio automático</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-600">🤖</span>
                    <span>Usar a IA para dicas e insights de vendas</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-blue-600">📚</span>
                    <span>Cumprir checklist diário e treinamentos</span>
                  </li>
                </ul>
                <div className="rounded-lg bg-blue-50 p-3 text-xs text-blue-700 dark:bg-blue-950/30 dark:text-blue-300">
                  💡 <strong>Dica:</strong> Use o botão <strong>Tour Guiado</strong> (canto inferior esquerdo) para conhecer todas as funcionalidades.
                </div>
                <button
                  onClick={() => setMostrarBoasVindas(false)}
                  className="w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white shadow-lg hover:bg-blue-500"
                >
                  Começar a usar →
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {variant !== "top-minimal" && renderNavbar()}
    </div>
    </FilialProvider>
  );
}
// FORCE_REBUILD_$(date +%s)
// FORCE_KANBAN_VISIBLE_1785945322
// KANBAN_VISIBLE_1785947289
