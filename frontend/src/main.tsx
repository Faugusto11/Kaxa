import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { BrowserRouter } from "react-router";
import { AuthProvider } from './Context/AuthContext.tsx';
import { ThemeProvider } from './Context/ThemeContext.tsx';
import { iniciarDemoPrimeiroAcesso } from './demo/primeiroAcesso.ts';
import { iniciarModoLeve } from './lib/modoLeve.ts';

// Precisa rodar antes do React montar: o AuthProvider já checa a sessão no primeiro render.
iniciarDemoPrimeiroAcesso();
iniciarModoLeve();

// Cada tela é um arquivo com hash no nome (App.tsx). Depois de um deploy, uma aba aberta antes
// ainda pede os arquivos antigos, que não existem mais; recarregar busca a versão nova.
// Um recarregamento por minuto no máximo, para um arquivo que falte de verdade não virar laço.
window.addEventListener('vite:preloadError', () => {
  try {
    const ultimo = Number(sessionStorage.getItem('recarregadoPorDeploy') ?? 0);
    if (Date.now() - ultimo < 60_000) return;
    sessionStorage.setItem('recarregadoPorDeploy', String(Date.now()));
  } catch {
    // sessionStorage bloqueado: recarrega mesmo assim.
  }
  window.location.reload();
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  </StrictMode>,
)
