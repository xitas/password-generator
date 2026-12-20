'use strict';

/*
 * Tiny static file server for local testing (dev only, no dependencies). Serves the site under
 * /password-generator/, as GitHub Pages does, so a path that only works at the root fails here too.
 * Usage: node tools/serve.js [port]   (default 4173, binds to 127.0.0.1)
 *
 * Tests can start their own: startServer({ root, port }) -> { url, slow, close() }. With slow set
 * to true, the files in vendor/ arrive in small pieces.
 */
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const PREFIX = '/password-generator/';
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json'
};

/* The file for an address, or null. Windows paths ignore case but GitHub Pages does not: a path
   whose case is wrong finds nothing. */
function findFile(root, address) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(address, 'http://localhost').pathname);
  } catch (e) {
    return null;
  }
  if (!pathname.startsWith(PREFIX)) return null;
  if (pathname.endsWith('/')) pathname += 'index.html';
  const file = path.join(root, pathname.slice(PREFIX.length));
  if (!file.startsWith(root + path.sep)) return null;
  try {
    return fs.realpathSync.native(file) === file && fs.statSync(file).isFile() ? file : null;
  } catch (e) {
    return null; // missing
  }
}

/* Sends data in 50 pieces, 100 ms apart, until done or the browser hangs up. */
function sendSlowly(res, data) {
  const size = Math.ceil(data.length / 50);
  let at = 0;
  const timer = setInterval(() => {
    if (at >= data.length || res.destroyed) {
      clearInterval(timer);
      res.end();
      return;
    }
    res.write(data.subarray(at, at + size));
    at += size;
  }, 100);
}

function startServer({ root = path.resolve(__dirname, '..'), port = 0 } = {}) {
  const realRoot = fs.realpathSync.native(root);
  const site = { slow: false };
  const server = http.createServer((req, res) => {
    if (req.url === '/' || req.url === PREFIX.slice(0, -1)) {
      res.writeHead(302, { Location: PREFIX }).end();
      return;
    }
    const file = req.method === 'GET' || req.method === 'HEAD' ? findFile(realRoot, req.url) : null;
    if (!file) {
      res.writeHead(404).end();
      return;
    }
    const data = fs.readFileSync(file);
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    if (req.method === 'HEAD') res.end();
    else if (site.slow && file.includes(`${path.sep}vendor${path.sep}`)) sendSlowly(res, data);
    else res.end(data);
  });
  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => {
      site.url = `http://127.0.0.1:${server.address().port}${PREFIX}`;
      site.close = () => new Promise((done) => {
        server.close(done);
        server.closeAllConnections();
      });
      resolve(site);
    });
  });
}

module.exports = { startServer };

if (require.main === module) {
  startServer({ port: Number(process.argv[2]) || 4173 }).then(({ url }) => console.log(`Serving ${url}`));
}
