import { resolve } from "node:path"
import { readdirSync } from "node:fs"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

// Vite copies public verbatim (even ignored files) and bypasses fs.deny there.
const assets = new Set(["brief.svg", "vite.svg", "_headers"])
for (const entry of readdirSync(resolve(import.meta.dirname, "public"), {
  withFileTypes: true,
})) {
  if (!entry.isFile() || !assets.has(entry.name))
    throw new Error(
      "Review unexpected public assets before serving or building."
    )
}

export default defineConfig({
  envPrefix: [],
  plugins: [react(), tailwindcss()],
  server: {
    fs: {
      deny: [
        ".env*",
        ".dev.vars*",
        ".npmrc",
        "*.{crt,pem,key,p12,pfx,har,log}",
        "**/{logs,test-results,playwright-report,blob-report,.tmp}/**",
        "**/.git/**",
        "**/.wrangler/**",
      ],
    },
    proxy: {
      "/api/": { target: "http://127.0.0.1:8787", changeOrigin: false },
    },
  },
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./src"),
    },
  },
})
