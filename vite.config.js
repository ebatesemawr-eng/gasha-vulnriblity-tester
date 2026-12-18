import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import adminHandler from './api/admin.js';
import scanHistoryHandler from './api/scan/history.js';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const frontendRoot = fileURLToPath(new URL('./gasha-frontend/', import.meta.url));
const frontendRequire = createRequire(new URL('./gasha-frontend/package.json', import.meta.url));
const viteModulePath = frontendRequire.resolve('vite');

function localFunction(handler) {
  return async (req, res, next) => {
    try {
      const requestUrl = new URL(req.url || '/', 'http://localhost');
      req.query = Object.fromEntries(requestUrl.searchParams);
      req.body = {};

      if (req.method === 'POST') {
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        const rawBody = Buffer.concat(chunks).toString('utf8');
        req.body = rawBody ? JSON.parse(rawBody) : {};
      }

      let statusCode = 200;
      const response = {
        status(code) {
          statusCode = code;
          return this;
        },
        json(body) {
          res.statusCode = statusCode;
          res.setHeader('content-type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(body));
        },
      };

      await handler(req, response);
    } catch (error) {
      if (error instanceof SyntaxError) {
        res.statusCode = 400;
        res.setHeader('content-type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: 'Invalid JSON request body.' }));
        return;
      }
      next(error);
    }
  };
}

function localApiRoutes() {
  return {
    name: 'gasha-local-api-routes',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api/admin', localFunction(adminHandler));
      server.middlewares.use('/api/scan/history', localFunction(scanHistoryHandler));
    },
  };
}

// Vercel Dev detects Vite from the repository root. Keep the actual Vite
// application rooted in the frontend directory so index.html is treated as
// the entry document rather than as an imported JavaScript module.
export default async ({ mode }) => {
  const { loadEnv } = await import(pathToFileURL(viteModulePath));
  // Read server-only values from the root .env without exposing them to the
  // browser. Vite only publishes values with the VITE_ prefix.
  Object.assign(process.env, loadEnv(mode, repoRoot, ''));

  return {
    root: frontendRoot,
    plugins: [localApiRoutes()],
    server: {
      proxy: {
        '/api/semgrep': { target: 'http://127.0.0.1:8010', changeOrigin: true },
      },
    },
  };
};
