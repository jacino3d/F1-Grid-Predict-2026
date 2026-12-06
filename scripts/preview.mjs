import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve, extname, sep} from 'node:path';
const root = resolve('.');
http.createServer(async (req,res) => {
  const pathname = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  const path = resolve(root, '.' + (pathname === '/' ? '/dev/index.html' : pathname));
  if (!path.startsWith(root + sep) || !['/dev/','/src/'].some(prefix => (pathname === '/' ? '/dev/index.html' : pathname).startsWith(prefix))) {res.writeHead(403).end(); return;}
  try {res.setHeader('Content-Type',({'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.json':'application/json'})[extname(path)] ?? 'text/plain'); res.end(await readFile(path));}
  catch {res.writeHead(404).end();}
}).listen(4173,'127.0.0.1',()=>console.log('Development preview: http://127.0.0.1:4173'));
