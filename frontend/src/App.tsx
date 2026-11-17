import { CAMPANHAS_ATIVAS } from "./model/promocaoModel";
import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";

import Sidebar from "./components/Sidebar/Sidebar";
import Header from "./components/Header";

import Login from "./pages/Login/Login";
import RecoverPassword from "./pages/Login/RecoverPassword";
import EditPassword from "./pages/Login/EditPassword";

import { useAuthContext } from "./Context/AuthContext";
import { SidebarProvider, useSidebar } from "./Context/SidebarContext";
import { DemoModeProvider } from "./Context/DemoModeContext";
import { ProtectedRoute } from "./middleware/middleware";
import { ProductProvider } from "./Context/ProductContext";
import { FamiliesProvider } from "./Context/FamiliesContext";
import { CategoriesProvider } from "./Context/CategoriesContext";
import { AnuncioProvider } from "./Context/AdsContext";
import { MercadoLivreProvider } from "./Context/MercadoLivreContext";
import {
  AvisoMercadoLivreDesconectado,
  RotaExigeMercadoLivre,
  RotaExigeMercadoLivreComAcervo,
} from "./components/MercadoLivreDesconectado";
import { UnsavedChangesProvider } from "./Context/UnsavedChangesContext";
import { ConfirmacaoProvider } from "./Context/ConfirmacaoContext";
import { NotificacoesProvider } from "./Context/NotificacoesContext";

// Cada tela vira um arquivo à parte, baixado só quando é aberta: quem só usa Vendas não baixa o
// código de Anúncios, e o primeiro carregamento (login) fica leve em aparelho fraco. Login e troca
// de senha ficam no pacote principal, porque são a primeira tela de quem chega.
const Home = lazy(() => import("./pages/Home/Home"));
const Products = lazy(() => import("./pages/Products/Products"));
const EditProducts = lazy(() => import("./pages/Products/EditProducts"));
const ViewProduct = lazy(() => import("./pages/Products/ViewProduct"));
const CreateProductsManual = lazy(() => import("./pages/Products/CreateProducts/CreateProductsManual"));
const CreateProductsXML = lazy(() => import("./pages/Products/CreateProducts/CreateProductsXML"));
const Categories = lazy(() => import("./pages/Categories/Categories"));
const CreateCategorie = lazy(() => import("./pages/Categories/CreateCategorie"));
const EditCategorie = lazy(() => import("./pages/Categories/EditCategorie"));
const Ads = lazy(() => import("./pages/Ads/Ads"));
const AdsCreate = lazy(() => import("./pages/Ads/AdsCreate"));
const AdsEdit = lazy(() => import("./pages/Ads/AdsEdit"));
const SizeCharts = lazy(() => import("./pages/Ads/SizeCharts"));
const Promotions = lazy(() => import("./pages/Ads/Promotions"));
const Finances = lazy(() => import("./pages/Finances/Finances"));
const PurchaseDetail = lazy(() => import("./pages/Finances/PurchaseDetail"));
const SaleDetail = lazy(() => import("./pages/Finances/SaleDetail"));
const Families = lazy(() => import("./pages/Families/Families"));
const CreateFamilie = lazy(() => import("./pages/Families/CreateFamilie"));
const EditFamilie = lazy(() => import("./pages/Families/EditFamilie"));
const Config = lazy(() => import("./pages/Config/Config"));
const Notificacoes = lazy(() => import("./pages/Notificacoes/Notificacoes"));

function CarregandoTela() {
  return (
    <div className="flex justify-center py-24">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
    </div>
  );
}

function AuthenticatedApp() {
  return (
    <ProductProvider>
      <FamiliesProvider>
        <CategoriesProvider>
          <AnuncioProvider>
            <MercadoLivreProvider>
              <AuthenticatedLayout />
            </MercadoLivreProvider>
          </AnuncioProvider>
        </CategoriesProvider>
      </FamiliesProvider>
    </ProductProvider>
  );
}

function AuthenticatedLayout() {
  const { alterarSenha } = useAuthContext();
  const { isPinned } = useSidebar();

  return (
    <UnsavedChangesProvider>
    <ConfirmacaoProvider>
    <NotificacoesProvider>
    <div className="bg-background text-foreground flex h-screen overflow-hidden">
      <Sidebar />
      <main
        className={`flex-1 flex flex-col overflow-hidden [transition:margin-left_0.45s_cubic-bezier(0.4,0,0.2,1)] ${
          isPinned ? "md:ml-[265px]" : "md:ml-[72px]"
        }`}
      >
        <Header />
        <AvisoMercadoLivreDesconectado />
        {/* scrollbar-gutter: espaço da barra de rolagem sempre reservado, para a largura útil não
            mudar entre uma tela curta (sem barra) e uma longa (com barra). */}
        <div className="flex-1 overflow-y-auto [scrollbar-gutter:stable] pb-14 md:pb-0">
          <Suspense fallback={<CarregandoTela />}>
          <Routes>
            <Route element={<ProtectedRoute session={true} />}>
              <Route path="/" element={<Home />} />

              <Route path="/produtos" element={<Products />} />
              <Route path="/produtos/view/:id" element={<ViewProduct />} />
              <Route path="/produtos/criar/manual" element={<CreateProductsManual />} />
              <Route path="/produtos/criar/xml" element={<CreateProductsXML />} />
              <Route path="/produtos/editar/:id" element={<EditProducts />} />

              <Route path="/categorias" element={<Categories />} />
              <Route path="/categorias/criar" element={<CreateCategorie />} />
              <Route path="/categorias/editar/:id" element={<EditCategorie />} />

              {/* Criar e editar anúncio exigem a conta conectada em qualquer situação: publicar
                  passa por OAuth, tendo acervo ou não. */}
              <Route element={<RotaExigeMercadoLivre />}>
                <Route path="/anuncios/criar" element={<AdsCreate />} />
                <Route path="/anuncios/editar/:id" element={<AdsEdit />} />
                <Route path="/anuncios/tabelas-medidas" element={<SizeCharts />} />
                {CAMPANHAS_ATIVAS && <Route path="/anuncios/campanhas" element={<Promotions />} />}
              </Route>

              {/* Anúncios e Financeiro mostram o acervo trazido do ML. Só fecham para quem já
                  integrou e perdeu a conexão; numa instalação nova abrem vazias, como antes. */}
              <Route element={<RotaExigeMercadoLivreComAcervo />}>
                <Route path="/anuncios" element={<Ads />} />

                <Route path="/financeiro" element={<Finances />} />
                <Route path="/financeiro/compras/:id" element={<PurchaseDetail />} />
                <Route path="/financeiro/vendas/:id" element={<SaleDetail />} />
              </Route>

              <Route path="/familias" element={<Families />} />
              <Route path="/familias/criar" element={<CreateFamilie />} />
              <Route path="/familias/editar/:id" element={<EditFamilie />} />

              <Route path="/configuracoes" element={<Config />} />
              <Route path="/notificacoes" element={<Notificacoes />} />
            </Route>

            <Route
              path="/alterar-senha"
              element={alterarSenha ? <EditPassword /> : <Navigate to="/" replace />}
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </Suspense>
        </div>
      </main>
    </div>
    </NotificacoesProvider>
    </ConfirmacaoProvider>
    </UnsavedChangesProvider>
  );
}

function AppLayout() {
  const { session, alterarSenha } = useAuthContext();

  if (session === null) {
    return (
      <div className="bg-background text-foreground flex h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!session) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/recuperar-senha" element={<RecoverPassword />} />
        <Route
          path="/alterar-senha"
          element={alterarSenha ? <EditPassword /> : <Navigate to="/login" replace />}
        />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  // session === true: monta providers e layout autenticado
  return <AuthenticatedApp />;
}

function App() {
  return (
    <DemoModeProvider>
      <SidebarProvider>
        <AppLayout />
        <Toaster />
      </SidebarProvider>
    </DemoModeProvider>
  );
}

export default App;
