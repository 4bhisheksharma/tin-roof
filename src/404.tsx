import '@fontsource/laila/latin-400.css'
import '@fontsource/laila/latin-500.css'
import '@fontsource/laila/latin-700.css'
import './kit/older.ts'
import './kit/kit.css'
import './app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { NotFound } from './kit/NotFound.tsx'
import { Scene, Zero } from './Lost.tsx'
import './lost.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <NotFound
      siteName="Tin Roof"
      headline="Only rain here"
      note="There’s no page under this roof. Listen for a second, then head back in."
      act="Light the lamp"
      zero={<Zero />}
      scene={<Scene />}
    />
  </StrictMode>,
)
