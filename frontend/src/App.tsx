import { Routes, Route, useLocation, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { useState } from "react";

import Sidebar from "./components/Sidebar";
import Navbar from "./components/Navbar";

import Login from "./pages/Login/Login";
import RecoverPassword from "./pages/Login/RecoverPassword";
import EditPassword from "./pages/Login/EditPassword";
import Home from "./pages/Home/Home";

import Products from "./pages/Products/Products";
import EditProducts from "./pages/Products/EditProducts";
import CreateProductsManual from "./pages/Products/CreateProducts/CreateProductsManual";
import CreateProductsNF from "./pages/Products/CreateProducts/CreateProductsNF";

import Ads from "./pages/Ads/Ads";
import AdsCreate from "./pages/Ads/AdsCreate";

import Finances from "./pages/Finances/Finances";

import Families from "./pages/Families/Families";

import Config from "./pages/Config/Config";
import { useAuthContext } from "./Context/AuthContext";

function App() {
  const {session} = useAuthContext()
  const location = useLocation();
  const isAuthRoute = ["/login", "/recover-password", "/edit-password"].includes(location.pathname);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="bg-background text-foreground flex min-h-screen">
      {!isAuthRoute && <Sidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />}

      <main className={`${!isAuthRoute ? 'md:ml-64' : ''} flex-1 flex flex-col min-h-screen transition-all duration-300 w-full overflow-hidden`}>
        {!isAuthRoute && <Navbar setSidebarOpen={setSidebarOpen} />}

        <Routes>
          <Route path="/" element={<Home />} />
          {/* rotas do login */}
          <Route
            path="/login"
            element={session ? <Navigate to={"/"} /> : <Login />}
          />
          <Route path="/recuperar-senha" element={<RecoverPassword />} />
          <Route path="/alterar-senha" element={<EditPassword />} />

          {/* rotas dos produtos */}
          <Route path="/produtos" element={<Products />} />
          <Route
            path="/produtos/criar/manual"
            element={<CreateProductsManual />}
          />
          <Route path="/produtos/criar/nf" element={<CreateProductsNF />} />
          <Route path="/produtos/editar" element={<EditProducts />} />

          {/* rotas dos anúncios */}
          <Route path="/anuncios" element={<Ads />} />
          <Route path="/anuncios/criar" element={<AdsCreate />} />

          {/* rotas do financeiro */}
          <Route path="/financeiro" element={<Finances />} />

          {/* rotas de famílias */}
          <Route path="/familias" element={<Families />} />

          {/* rota de configuração */}
          <Route path="/configuracoes" element={<Config />} />
        </Routes>
      </main>
      <Toaster />
    </div>
  );
}

export default App;
