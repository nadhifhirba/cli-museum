import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/sometype-mono/latin-400.css'
import '@fontsource/sometype-mono/latin-600.css'
import '@fontsource/geist-mono/latin-400.css'
import '@fontsource/geist-mono/latin-600.css'
import '@fontsource-variable/libre-caslon-condensed/wght.css'
import '@fontsource-variable/libre-caslon-condensed/wght-italic.css'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
