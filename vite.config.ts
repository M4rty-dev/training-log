import tailwind from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
export default defineConfig({ base: './', plugins: [react(), tailwind()], build: { target: 'es2022', chunkSizeWarningLimit: 900 }, test: { include: ['tests/**/*.test.ts'], setupFiles: ['tests/setup.ts'] } })
