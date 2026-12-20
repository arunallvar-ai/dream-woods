// Tiny stand-in for Supabase's Kong gateway: /auth/v1 -> GoTrue, /rest/v1 -> PostgREST.
import http from 'node:http';
const port = Number(process.env.GATEWAY_PORT ?? 54321);
const routes = [
  ['/auth/v1', Number(process.env.GOTRUE_PORT ?? 54324)],
  ['/rest/v1', Number(process.env.POSTGREST_PORT ?? 54323)],
];
http
  .createServer((req, res) => {
    const hit = routes.find(([p]) => req.url.startsWith(p));
    if (!hit) {
      res.writeHead(404, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ message: 'no route' }));
    }
    const [prefix, target] = hit;
    const headers = { ...req.headers, host: `127.0.0.1:${target}` };
    const up = http.request(
      { host: '127.0.0.1', port: target, method: req.method, path: req.url.slice(prefix.length) || '/', headers },
      (r) => {
        res.writeHead(r.statusCode ?? 502, r.headers);
        r.pipe(res);
      },
    );
    up.on('error', (e) => {
      res.writeHead(502, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ message: String(e) }));
    });
    req.pipe(up);
  })
  .listen(port, '127.0.0.1', () => console.log(`gateway on :${port}`));
