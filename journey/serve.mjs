// Serves the finished page at http://localhost:4173, to this computer only. It reads the file afresh each time, so a rebuild shows after a refresh.
import http from 'http'; import fs from 'fs';
const port = +process.env.PORT || 4173, page = new URL('./index.html', import.meta.url);
http.createServer((q, r) => {
  if (q.url.split(/[?#]/)[0] !== '/' && !q.url.startsWith('/index.html')) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); fs.createReadStream(page).pipe(r);
}).listen(port, 'localhost', () => console.log('http://localhost:' + port));
