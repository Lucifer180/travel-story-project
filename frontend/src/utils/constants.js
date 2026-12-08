// Backend address. Override with VITE_API_URL in frontend/.env (see .env.example).
export const BASE_URL = import.meta.env.VITE_API_URL || `http://localhost:8001`

// The path the app is served from: "" locally, "/travel-story-project" on GitHub Pages
export const APP_BASE_PATH = import.meta.env.BASE_URL.replace(/\/$/, '')

// Full browser URL of a page in this app, e.g. appUrl('/shared/abc')
export const appUrl = (path) => `${window.location.origin}${APP_BASE_PATH}${path}`
