import {readFile} from 'node:fs/promises';
import {reconcile2026} from '../server/reconcile.mjs';
const paths=process.argv.slice(2);if(paths.length!==3)throw new Error('Usage: reconcile-2026.mjs original.json restored-or-migrated.json owner-verified-reference.json');
const [before,after,reference]=await Promise.all(paths.map(async path=>JSON.parse(await readFile(path,'utf8'))));
console.log(JSON.stringify(reconcile2026(before,after,reference),null,2));
