// Standalone API server (optional). `npm run dev` already serves /api through Vite.
import http from 'node:http';
import { createApiHandler } from './app.mjs';

const api = createApiHandler();
const port = Number(process.env.PORT || 8787);
http
  .createServer((req, res) => api(req, res, () => {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end('{"error":"Not found"}');
  }))
  .listen(port, () => console.log(`FleetMind API on http://localhost:${port}/api`));
