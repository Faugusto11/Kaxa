import { Routes, Route } from "react-router-dom";
import { Toaster } from "react-hot-toast";

import Sidebar from "./components/Sidebar";
import Navbar from "./components/Navbar";

import Login from "./pages/Login/Login";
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




function App() {
  return (
    <div className="bg-background text-foreground flex min-h-screen">
      <Sidebar />

      <main className="md:ml-64 flex-1 flex flex-col min-h-screen transition-all duration-300 w-full overflow-hidden">
        <Navbar />

        <Routes>
          <Route path="/" element={<Home />} />
          {/* rotas do login */}
          <Route path="/login" element={<Login />} />
          
          {/* rotas dos produtos */}
          <Route path="/produtos" element={<Products />} />
          <Route path="/produtos/criar/manual" element={<CreateProductsManual />} />
          <Route path="/produtos/criar/nf" element={<CreateProductsNF />} />
          <Route path="/produtos/editar" element={<EditProducts />} />

          {/* rotas dos anúncios */}
          <Route path="/ads" element={<Ads />} />
          <Route path="/ads/create" element={<AdsCreate />} />

          {/* rotas do financeiro */}
          <Route path="/finances" element={<Finances />} />

          {/* rotas de famílias */}
          <Route path="/families" element={<Families />} />

          {/* rota de configuração */}
          <Route path="/config" element={<Config />} />
        </Routes>
      </main>
      <Toaster />
    </div>
  );
}

export default App;
