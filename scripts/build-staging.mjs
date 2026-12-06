import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {build} from 'esbuild';
const path=process.argv[2];if(!path)throw new Error('Explicit staging configuration path required');
const config=JSON.parse(await readFile(path,'utf8'));
if(!/^f1-grid-predict-staging-[a-z0-9-]+$/.test(config.projectId)||config.authDomain!==`${config.projectId}.firebaseapp.com`||!config.apiKey||!config.appId)throw new Error('Invalid staging configuration');
await mkdir('staging-dist',{recursive:true});
await build({entryPoints:['dev/connected.mjs'],bundle:true,format:'esm',outfile:'staging-dist/app.js',minify:true,define:{__F1_EMULATOR__:'false','globalThis.__F1_STAGING__':JSON.stringify(config)}});
let html=await readFile('dev/index.html','utf8');html=html.replace('/dev/style.css','/style.css').replace('/dev/generated/app.js','/app.js').replace('FIREBASE EMULATORS · DADOS DE DESENVOLVIMENTO · SEM PRODUÇÃO','STAGING · AMBIENTE SEPARADO · SEM PRODUÇÃO');
await writeFile('staging-dist/index.html',html);await copyFile('dev/style.css','staging-dist/style.css');console.log('Staging build prepared; nothing deployed');
