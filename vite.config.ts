import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react-swc"
import { defineConfig } from "vite"
import { CommitHashPlugin } from "vite-plugin-commit-hash"
import { VitePWA } from "vite-plugin-pwa"
import { viteStaticCopy } from "vite-plugin-static-copy"
import svgr from "vite-plugin-svgr"

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    svgr(),
    CommitHashPlugin({ noPrefix: false, noVirtual: false }),
    // Files pdf.js loads on demand: CMaps and fonts for text, color profiles, and image decoders.
    // Copied before VitePWA runs, so the service worker precaches them.
    viteStaticCopy({
      targets: [
        {
          src: [
            "node_modules/pdfjs-dist/{cmaps,iccs,standard_fonts}/*",
            "node_modules/pdfjs-dist/wasm/{jbig2,openjpeg,qcms_bg}.wasm",
          ],
          dest: "pdfjs",
          rename: { stripBase: 2 },
        },
      ],
    }),
    VitePWA({
      registerType: "autoUpdate",
      workbox: {
        // The default patterns, plus pdf.js's worker (.mjs) and the files above, so PDFs open offline.
        globPatterns: ["**/*.{js,mjs,wasm,css,html,bcmap,pfb,ttf,icc}"],
      },
    }),
  ],
  define: {
    APP_VERSION: JSON.stringify(process.env.npm_package_version),
  },
  optimizeDeps: {
    // libarchive.js's worker loads libarchive.wasm from its own folder, so the dev server must
    // serve it from node_modules instead of pre-bundling it into node_modules/.vite.
    exclude: ["libarchive.js"],
  },
})
