import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
// VITE_BASE_PATH is the sub-path the app is served from. GitHub Pages serves a
// project site at /<repo-name>/, so the deploy workflow sets it; locally it's "/".
export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [react()],
})
