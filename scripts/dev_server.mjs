#!/usr/bin/env node
/**
 * Cross-platform zero-dependency static dev server for 《青云问道 · 武当》.
 * Resolves / -> web/v7-opening.html, /js/* -> web/js/*, /data/* -> web/data/*,
 * and all other assets from public/ — works identically on Windows, macOS, and Linux
 * without relying on POSIX symlinks inside public/.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || process.argv[2] || 4173);
const HOST = process.env.HOST || '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.hdr': 'application/octet-stream',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8'
};

function resolveAssetPath(rawUrl) {
  let urlPath;
  try {
    urlPath = decodeURIComponent((rawUrl || '/').split('?')[0]);
  } catch {
    return { status: 400, filePath: null };
  }
  if (urlPath.includes('\\')) return { status: 403, filePath: null };
  const clean = path.posix.normalize(urlPath);
  if (clean.includes('..')) return { status: 403, filePath: null };

  if (clean === '/' || clean === '/index.html' || clean === '/v7-opening' || clean === '/v7-opening.html') {
    return { status: 200, filePath: path.join(ROOT, 'web', 'v7-opening.html') };
  }
  if (clean.startsWith('/js/')) {
    return { status: 200, filePath: path.join(ROOT, 'web', clean.slice(1)) };
  }
  if (clean.startsWith('/data/')) {
    return { status: 200, filePath: path.join(ROOT, 'web', clean.slice(1)) };
  }
  return { status: 200, filePath: path.join(ROOT, 'public', clean.slice(1)) };
}

const server = http.createServer((req, res) => {
  const { status, filePath } = resolveAssetPath(req.url);
  if (!filePath) {
    res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(status === 400 ? 'Bad Request' : 'Forbidden');
    return;
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(`Not Found: ${req.url}`);
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME[ext] || 'application/octet-stream';
    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stat.size,
      'Cache-Control': 'no-cache'
    });

    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`[wudang-dev] serving at http://${HOST}:${PORT}/ (root: ${ROOT})`);
});
