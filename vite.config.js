import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import adminHandler from './api/admin.js';
import scanHistoryHandler from './api/scan/history.js';
import scanHandler from './api/scan.js';
import scanActiveHandler from './api/scan/active.js';
import scanStatusHandler from './api/scan/status.js';
import scanResultsHandler from './api/scan/results.js';
import scanStopHandler from './api/scan/stop.js';
import domainsHandler from './api/domains.js';
import domainChallengeHandler from './api/domains/challenge.js';
import domainVerifyHandler from './api/domains/verify.js';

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
        setHeader(name, value) {
          res.setHeader(name, value);
          return this;
        },
        status(code) {
          statusCode = code;
          return this;
        },
        json(body) {
          res.statusCode = statusCode;
          res.setHeader('content-type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(body));
          return this;
        },
        end(body = '') {
          res.statusCode = statusCode;
          res.end(body);
          return this;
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
      server.middlewares.use('/api/domains/challenge', localFunction(domainChallengeHandler));
      server.middlewares.use('/api/domains/verify', localFunction(domainVerifyHandler));
      server.middlewares.use('/api/domains', localFunction(domainsHandler));
      server.middlewares.use('/api/scan/active', localFunction(scanActiveHandler));
      server.middlewares.use('/api/scan/status', localFunction(scanStatusHandler));
      server.middlewares.use('/api/scan/results', localFunction(scanResultsHandler));
      server.middlewares.use('/api/scan/stop', localFunction(scanStopHandler));
      server.middlewares.use('/api/scan', localFunction(scanHandler));
    },
  };
}




export default async ({ mode }) => {
  const { loadEnv } = await import(pathToFileURL(viteModulePath));


  Object.assign(process.env, loadEnv(mode, repoRoot, ''));

  return {
    root: frontendRoot,
    plugins: [localApiRoutes()],
  };
};
