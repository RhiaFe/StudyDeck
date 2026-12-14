import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'
import { studyDeckAi } from './server/ai-plugin.ts'

export default defineConfig(({ mode }) => {
  // Loads every key from .env (not only VITE_ ones) for the server side.
  // ANTHROPIC_API_KEY is used by the local AI endpoint and is never bundled into the app.
  const env = loadEnv(mode, process.cwd(), '')
  return {
    // GitHub Pages serves the site from /StudyDeck/; the deploy workflow sets BASE_PATH. Locally it stays /.
    base: process.env.BASE_PATH || '/',
    plugins: [react(), tailwindcss(), studyDeckAi(env.ANTHROPIC_API_KEY)],
    test: { environment: 'node' },
  } as never
})
