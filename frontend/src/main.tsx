import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { BrowserRouter } from "react-router";
import { ProductProvider } from './Context/ProductContext.tsx';
import { AuthProvider } from './Context/AuthContext.tsx';
import { FamiliesProvider } from './Context/FamiliesContext.tsx';


createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ProductProvider>
          <FamiliesProvider>
            <App />
          </FamiliesProvider>
        </ProductProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
