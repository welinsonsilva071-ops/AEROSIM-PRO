import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface ClientMeta {
  ws: WebSocket;
  sessionId: string;
  role: 'sim' | 'remote';
}

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: Date.now() });
  });

  // WebSocket hub for Remote Flight Control & Telemetry Link
  const wss = new WebSocketServer({ server, path: '/ws/remote' });
  const clients = new Map<WebSocket, ClientMeta>();

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url || '/ws/remote', `http://${req.headers.host || 'localhost'}`);
    const sessionId = (url.searchParams.get('session') || 'DEFAULT').toUpperCase().slice(0, 16);
    const roleParam = url.searchParams.get('role');
    const role: 'sim' | 'remote' = roleParam === 'remote' ? 'remote' : 'sim';

    clients.set(ws, { ws, sessionId, role });

    // Notify peers in the same session
    broadcastToSession(sessionId, ws, JSON.stringify({
      type: 'peer_status',
      role,
      connected: true,
      peers: countPeers(sessionId),
    }));

    ws.send(JSON.stringify({
      type: 'session_joined',
      sessionId,
      role,
      peers: countPeers(sessionId),
    }));

    ws.on('message', (raw) => {
      const meta = clients.get(ws);
      if (!meta) return;
      const text = typeof raw === 'string' ? raw : raw.toString('utf-8');
      broadcastToSession(meta.sessionId, ws, text);
    });

    ws.on('close', () => {
      const meta = clients.get(ws);
      clients.delete(ws);
      if (meta) {
        broadcastToSession(meta.sessionId, ws, JSON.stringify({
          type: 'peer_status',
          role: meta.role,
          connected: false,
          peers: countPeers(meta.sessionId),
        }));
      }
    });
  });

  function countPeers(sessionId: string) {
    let sim = 0;
    let remote = 0;
    for (const c of clients.values()) {
      if (c.sessionId === sessionId && c.ws.readyState === WebSocket.OPEN) {
        if (c.role === 'sim') sim++;
        else remote++;
      }
    }
    return { sim, remote };
  }

  function broadcastToSession(sessionId: string, sender: WebSocket, payload: string) {
    for (const c of clients.values()) {
      if (c.sessionId === sessionId && c.ws !== sender && c.ws.readyState === WebSocket.OPEN) {
        c.ws.send(payload);
      }
    }
  }

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`AeroSim Pro server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
