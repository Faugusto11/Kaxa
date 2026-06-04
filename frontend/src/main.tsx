import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

const mq = window.matchMedia('(prefers-color-scheme: dark)')
const applyTheme = (dark: boolean) =>
  document.documentElement.classList.toggle('dark', dark)
applyTheme(mq.matches)
mq.addEventListener('change', e => applyTheme(e.matches))
import App from './App.tsx'
import { BrowserRouter } from "react-router";
import { AuthProvider } from './Context/AuthContext.tsx';


createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
