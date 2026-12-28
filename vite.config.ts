import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** Typefaces the first screen needs, by the start of their file names. */
const firstFonts = ['laila-latin-400']

/** Link previews need a full address. Set SITE_URL to build for another one. */
const address = (process.env.SITE_URL ?? 'https://tinroof.usethisweb.com').replace(/\/$/, '')

function page(): Plugin {
  return {
    name: 'page',
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        const files = Object.keys(bundle ?? {}).filter(
          (file) => file.endsWith('.woff2') && firstFonts.some((font) => file.includes(font)),
        )
        return {
          html: html.replaceAll('%ADDRESS%', address),
          tags: files.map((file) => ({
            tag: 'link',
            attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `./${file}`, crossorigin: '' },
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
    // Typefaces stay files, so only the ones a page uses are fetched.
    assetsInlineLimit: (file) => (file.endsWith('.woff2') ? false : undefined),
  },
})
