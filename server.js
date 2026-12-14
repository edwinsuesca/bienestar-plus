#!/usr/bin/env node
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const PORT = Number(process.argv[2]) || 8080;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.ico': 'image/x-icon',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.pdf': 'application/pdf'
};

function resolve(urlPath) {
  let p = decodeURIComponent(urlPath.split('?')[0].split('#')[0]);
  if (p.endsWith('/index.html')) {
    return { redirect: p.slice(0, -'index.html'.length) };
  }
  let file = path.join(ROOT, p);
  let stat;
  try {
    stat = fs.statSync(file);
  } catch (e) {
    return null;
  }
  if (stat.isDirectory()) {
    if (!p.endsWith('/')) return { redirect: p + '/' };
    const index = path.join(file, 'index.html');
    if (fs.existsSync(index)) return { file: index };
    return null;
  }
  return { file };
}

const server = http.createServer((req, res) => {
  const qs = (req.url.split('?')[1] || '') ? '?' + req.url.split('?')[1] : '';
  const result = resolve(req.url);
  if (!result) {
    const notFound = path.join(ROOT, '404.html');
    if (fs.existsSync(notFound)) {
      res.writeHead(404, { 'Content-Type': MIME['.html'] });
      res.end(fs.readFileSync(notFound));
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 — No encontrado');
    }
    return;
  }
  if (result.redirect) {
    res.writeHead(302, { Location: result.redirect + qs, 'Cache-Control': 'no-store' });
    res.end();
    return;
  }
  const ext = path.extname(result.file).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': 'no-store'
  });
  fs.createReadStream(result.file).pipe(res);
});

server.listen(PORT, () => {
  console.log('');
  console.log('  Droguería Bienestar Plus — sistema local');
  console.log('  ────────────────────────────────────────────');
  console.log('  Sitio público:    http://localhost:' + PORT + '/');
  console.log('  Catálogo:         http://localhost:' + PORT + '/catalogo/');
  console.log('  Panel admin:      http://localhost:' + PORT + '/admin/');
  console.log('');
  console.log('  Admin: admin@bienestarplus.example / Bienestar2026*');
  console.log('  Detén el servidor con Ctrl+C');
  console.log('');
});
