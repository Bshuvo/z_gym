import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// The React app runs on http://localhost:5173 and talks to the API on http://localhost:4000/api
// (see VITE_API_URL in .env). The backend allows this origin through CORS (CLIENT_ORIGIN).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, strictPort: true },
});
