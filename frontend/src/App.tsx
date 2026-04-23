import Home from "./pages/Home/Home";
import { Routes, Route } from "react-router-dom";
import Sidebar from "./components/Sidebar";
import Navbar from "./components/Navbar";
import Products from "./pages/Products/Products";
import ProductsCreate from "./pages/Products/ProductsCreate";
import { Toaster } from "react-hot-toast";
import Ads from "./pages/Ads/Ads";
import AdsCreate from "./pages/Ads/AdsCreate";
import Finances from "./pages/Finances/Finances";
import Families from "./pages/Families/Families";

function App() {
  return (
    <div className="bg-background text-foreground flex min-h-screen">
      <Sidebar />

      <main className="md:ml-64 flex-1 flex flex-col min-h-screen transition-all duration-300 w-full overflow-hidden">
        <Navbar />

        <Routes>
          <Route path="/" element={<Home />} />
          
          {/* rotas dos produtos */}
          <Route path="/products" element={<Products />} />
          <Route path="/products/create" element={<ProductsCreate />} />

          {/* rotas dos anúncios */}
          <Route path="/ads" element={<Ads />} />
          <Route path="/ads/create" element={<AdsCreate />} />

          {/* rotas do financeiro */}
          <Route path="/finances" element={<Finances />} />

          {/* rotas de famílias */}
          <Route path="/families" element={<Families />} />
        </Routes>
      </main>
      <Toaster />
    </div>
  );
}

export default App;
