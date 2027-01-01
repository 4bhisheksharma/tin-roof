import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** Typefaces the first screen needs, by the start of their file names. */
const firstFonts = ['laila-latin-400']

/** Link previews need a full address. Set SITE_URL to build for another one. */
const address = (process.env.SITE_URL ?? 'https://tinroof.usethisweb.com').replace(/\/$/, '')

function page(): Plugin {
  const routes = new Map([
    ['/support', '/support.html'],
  ])
  return {
    name: 'page',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const clean = req.url?.split('?')[0] ?? '/'
        const hit = routes.get(clean)
        if (hit) req.url = hit
        else if (clean !== '/' && !clean.includes('.') && !clean.startsWith('/@') && !clean.startsWith('/src/') && !clean.startsWith('/node_modules/')) {
          req.url = '/404.html'
        }
        next()
      })
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, _res, next) => {
        const clean = req.url?.split('?')[0] ?? '/'
        const hit = routes.get(clean)
        if (hit) req.url = hit
        else if (clean !== '/' && !clean.includes('.') && !clean.startsWith('/assets/')) {
          req.url = '/404.html'
        }
        next()
      })
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle, path }) {
        const is404 = path.endsWith('/404.html') || path === '/404.html'
        const clean = path.replace(/^\/+|\/+$/g, '')
        const depth = clean.includes('/') ? clean.split('/').length - 1 : 0
        const up = is404 ? '/' : '../'.repeat(depth) || './'
        const normalizedHtml = is404
          ? html.replaceAll('%ADDRESS%', address).replace(/(href|src)="\.\//g, '$1="/')
          : html.replaceAll('%ADDRESS%', address)
        const files = Object.keys(bundle ?? {}).filter(
          (file) => file.endsWith('.woff2') && firstFonts.some((font) => file.includes(font)),
        )
        return {
          html: normalizedHtml,
          tags: files.map((file) => ({
            tag: 'link',
            attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `${up}${file}`, crossorigin: '' },
            injectTo: 'head' as const,
          })),
        }
      },
    },
  }
}

export default defineConfig({
  // Relative paths, so the build works on its own domain or inside a folder of another site.
  base: './',
  plugins: [react(), page()],
  // Older than Vite's default, for iPhones that stopped at iOS 15.
  build: {
    target: ['es2020', 'safari15', 'chrome100', 'firefox100'],
    rolldownOptions: { input: ['index.html', 'support.html', '404.html'] },
    // Typefaces stay files, so only the ones a page uses are fetched.
    assetsInlineLimit: (file) => (file.endsWith('.woff2') ? false : undefined),
  },
})
