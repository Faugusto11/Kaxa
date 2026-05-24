import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { BrowserRouter } from "react-router";
import { ProductProvider } from './Context/ProductContext.tsx';
import { AuthProvider } from './Context/AuthContext.tsx';
import { FamiliesProvider } from './Context/FamiliesContext.tsx';
import { CategoriesProvider } from './Context/CategoriesContext.tsx';


createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ProductProvider>
          <FamiliesProvider>
            <CategoriesProvider>
              <App />
            </CategoriesProvider>
          </FamiliesProvider>
        </ProductProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
