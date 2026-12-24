import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
test('portable static bundle contains only allowed files and matches hosting policy',async()=>{
 execFileSync(process.execPath,['tools/build-web.mjs'],{cwd:root});
 const names=(await readdir(new URL('../web-dist/',import.meta.url))).sort();
 assert.deepEqual(names,['_headers','app.js','index.html','stock.js','style.css']);
 const config=JSON.parse(await readFile(new URL('../vercel.json',import.meta.url),'utf8'));
 const expected='/*\n'+config.headers[0].headers.map(h=>'  '+h.key+': '+h.value).join('\n')+'\n';
 const actual=await readFile(new URL('../web-dist/_headers',import.meta.url),'utf8');
 assert.equal(actual,expected);
 assert.match(actual,/connect-src 'none'/);
 for(const file of names.filter(n=>n!=='_headers')){
  assert.deepEqual(await readFile(new URL('../web-dist/'+file,import.meta.url)),await readFile(new URL('../'+file,import.meta.url)));
 }
});
test('Render Blueprint mirrors the canonical hosting security policy',async()=>{
 const config=JSON.parse(await readFile(new URL('../vercel.json',import.meta.url),'utf8'));
 const yaml=(await readFile(new URL('../render.yaml',import.meta.url),'utf8')).replace(/\r\n/g,'\n');
 assert.match(yaml,/runtime: static/);
 assert.match(yaml,/staticPublishPath: web-dist/);
 assert.match(yaml,/buildCommand: node tools\/build-web.mjs/);
 for(const h of config.headers[0].headers){
  assert.ok(yaml.includes('      - path: /*\n        name: '+h.key+'\n        value: '+JSON.stringify(h.value)+'\n'));
 }
});
