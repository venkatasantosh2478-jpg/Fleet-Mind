import react from '@vitejs/plugin-react';
import { createApiHandler } from './server/app.mjs';

// Serves /api (SQLite backend) from the same origin as the app, in dev and preview.
const api = () => ({
  name: 'fleetmind-api',
  configureServer(server: { middlewares: { use: (fn: unknown) => void } }) {
    server.middlewares.use(createApiHandler());
  },
  configurePreviewServer(server: { middlewares: { use: (fn: unknown) => void } }) {
    server.middlewares.use(createApiHandler());
  },
});

export default { plugins: [react(), api()] };
