import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
// If building in GitHub Actions for GitHub Pages, base is '/recipes/', otherwise '/'
export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? '/recipes/' : './',
  plugins: [react()],
})
