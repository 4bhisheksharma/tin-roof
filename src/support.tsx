import '@fontsource/laila/latin-400.css'
import '@fontsource/laila/latin-500.css'
import '@fontsource/laila/latin-700.css'
import './kit/older.ts'
import './kit/kit.css'
import './app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Support } from './kit/Support.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Support siteName="Tin Roof" line="If the rain sent you to sleep, a plate of momo would be nice when you wake up." />
  </StrictMode>,
)
