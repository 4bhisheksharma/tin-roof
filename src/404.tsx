import '@fontsource/laila/latin-400.css'
import '@fontsource/laila/latin-500.css'
import '@fontsource/laila/latin-700.css'
import './kit/older.ts'
import './kit/kit.css'
import './app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { NotFound } from './kit/NotFound.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <NotFound
      siteName="Tin Roof"
      headline="Just rain on empty eaves"
      note="There is no mix tuned at this address."
    />
  </StrictMode>,
)
