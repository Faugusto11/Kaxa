import { Routes, Route, useLocation, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { useState } from "react";

import Sidebar from "./components/Sidebar/Sidebar";
import Navbar from "./components/Navbar";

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
import { ProtectedRoute } from "./middleware/middleware";

function App() {
  const { session, alterarSenha } = useAuthContext();
  const location = useLocation();
  const isAuthRoute = ["/login", "/recuperar-senha", "/alterar-senha"].includes(
    location.pathname,
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const loadingSession = session === null;

  return (
    <div className="bg-background text-foreground flex min-h-screen">
      {!isAuthRoute && !loadingSession && (
        <Sidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />
      )}

      <main
        className={`${!isAuthRoute && !loadingSession ? "md:ml-64" : ""} flex-1 flex flex-col min-h-screen transition-all duration-300 w-full overflow-hidden`}
      >
        {!isAuthRoute && !loadingSession && (
          <Navbar setSidebarOpen={setSidebarOpen} />
        )}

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
      </main>
      <Toaster />
    </div>
  );
}

export default App;
