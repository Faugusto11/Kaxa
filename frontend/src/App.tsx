import { Routes, Route, useLocation, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";

import Sidebar from "./components/Sidebar/Sidebar";
import Header from "./components/Header";

import Login from "./pages/Login/Login";
import RecoverPassword from "./pages/Login/RecoverPassword";
import EditPassword from "./pages/Login/EditPassword";
import Home from "./pages/Home/Home";

import Products from "./pages/Products/Products";
import EditProducts from "./pages/Products/EditProducts";
import CreateProductsManual from "./pages/Products/CreateProducts/CreateProductsManual";
import CreateProductsXML from "./pages/Products/CreateProducts/CreateProductsXML";

import Categories from "./pages/Categories/Categories";

import Ads from "./pages/Ads/Ads";
import AdsCreate from "./pages/Ads/AdsCreate";

import Finances from "./pages/Finances/Finances";

import Families from "./pages/Families/Families";
import CreateFamilie from "./pages/Families/CreateFamilie";
import ViewFamilie from "./pages/Families/ViewFamilie";

import Config from "./pages/Config/Config";
import { useAuthContext } from "./Context/AuthContext";
import { SidebarProvider, useSidebar } from "./Context/SidebarContext";
import { ProtectedRoute } from "./middleware/middleware";

function AppLayout() {
  const { session, alterarSenha } = useAuthContext();
  const { isPinned } = useSidebar();
  const location = useLocation();

  const isAuthRoute = ["/login", "/recuperar-senha", "/alterar-senha"].includes(
    location.pathname,
  );
  const loadingSession = session === null;
  const showShell = !isAuthRoute && !loadingSession;

  return (
    <div className="bg-background text-foreground flex h-screen overflow-hidden">
      {showShell && <Sidebar />}

      <main
        className={`flex-1 flex flex-col overflow-hidden [transition:margin-left_0.45s_cubic-bezier(0.4,0,0.2,1)] ${
          showShell ? (isPinned ? "md:ml-[265px]" : "md:ml-[72px]") : ""
        }`}
      >
        {showShell && <Header />}

        <div className={`flex-1 overflow-y-auto${showShell ? " pb-14 md:pb-0" : ""}`}>
        <Routes>
          {/* públicas */}
          <Route
            path="/login"
            element={session ? <Navigate to={"/"} /> : <Login />}
          />
          <Route
            path="/recuperar-senha"
            element={session ? <Navigate to={"/"} /> : <RecoverPassword />}
          />
          <Route
            path="/alterar-senha"
            element={alterarSenha && <EditPassword />}
          />

          {/* protegidas */}
          <Route element={<ProtectedRoute session={session} />}>
            <Route path="/" element={<Home />} />

            <Route path="/produtos" element={<Products />} />
            <Route
              path="/produtos/criar/manual"
              element={<CreateProductsManual />}
            />
            <Route path="/produtos/criar/xml" element={<CreateProductsXML />} />
            <Route path="/produtos/editar" element={<EditProducts />} />

            <Route path="/categorias" element={<Categories />} />

            <Route path="/anuncios" element={<Ads />} />
            <Route path="/anuncios/criar" element={<AdsCreate />} />

            <Route path="/financeiro" element={<Finances />} />

            <Route path="/familias" element={<Families />} />
            <Route path="/familias/criar" element={<CreateFamilie />} />
            <Route path="/familias/view/:id" element={<ViewFamilie />} />

            <Route path="/configuracoes" element={<Config />} />
          </Route>
        </Routes>
        </div>
      </main>
      <Toaster />
    </div>
  );
}

function App() {
  return (
    <SidebarProvider>
      <AppLayout />
    </SidebarProvider>
  );
}

export default App;
