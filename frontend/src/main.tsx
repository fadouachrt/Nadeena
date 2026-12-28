import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './shared/ui/ui.css'
import './index.css'
import { initTheme } from './shared/ui/theme.ts'
import { initLanguage } from './app/i18n/language'
import App from './App.tsx'

// Apply the saved (or system) light/dark theme before the first render.
initTheme()
// Apply the saved (or default) language and text direction before the first render.
initLanguage()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
