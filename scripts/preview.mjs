import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve, extname, sep} from 'node:path';
import {build} from 'esbuild';
import {auth,db,requireAdmin} from '../server/firebase.mjs';
import {execute} from '../server/operations.mjs';
import {synchronizeProvider} from '../server/provider-sync.mjs';
import {recordSecondaryVerification} from '../server/secondary.mjs';
await build({entryPoints:['dev/entry.mjs'],bundle:true,format:'esm',outfile:'dev/generated/app.js',sourcemap:true,define:{__F1_EMULATOR__:'true'}});
const root = resolve('.');
http.createServer(async (req,res) => {
  if(req.url.startsWith('/api/')) {
    res.setHeader('Content-Type','application/json');
    try {
      if(req.method!=='POST'||req.headers.origin && req.headers.origin!=='http://127.0.0.1:4173')throw new Error('permission-denied');
      let body='';for await(const chunk of req){body+=chunk;if(body.length>100000)throw new Error('Oversized request');}
      const input=JSON.parse(body||'{}');
      if(req.url==='/api/emulator-login') {
        if(!['dev-john','dev-renan','dev-ronaldo'].includes(input.uid))throw new Error('Unknown synthetic identity');
        res.end(JSON.stringify({token:await auth.createCustomToken(input.uid)}));return;
      }
      const actor=await requireAdmin((req.headers.authorization??'').replace(/^Bearer /,''));
      if(req.url!=='/api/admin')throw new Error('Unknown endpoint');
      if(input.action==='provider-sync'){res.end(JSON.stringify(await synchronizeProvider(db,actor,input.seasonId,{dryRun:input.dryRun!==false})));return;}
      if(input.action==='verify-source'){res.end(JSON.stringify(await recordSecondaryVerification(db,actor,input.seasonId,input)));return;}
      res.end(JSON.stringify(await execute(db,actor,input)));
    }catch(error){res.writeHead(403);res.end(JSON.stringify({error:error.message}));}
    return;
  }
  const pathname = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  const path = resolve(root, '.' + (pathname === '/' ? '/dev/index.html' : pathname));
  if (!path.startsWith(root + sep) || !['/dev/','/src/'].some(prefix => (pathname === '/' ? '/dev/index.html' : pathname).startsWith(prefix))) {res.writeHead(403).end(); return;}
  try {res.setHeader('Content-Type',({'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.json':'application/json'})[extname(path)] ?? 'text/plain'); res.end(await readFile(path));}
  catch {res.writeHead(404).end();}
}).listen(4173,'127.0.0.1',()=>console.log('Development preview: http://127.0.0.1:4173'));
