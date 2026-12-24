import { mkdir, copyFile, readFile, writeFile, readdir, lstat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const out=join(root,'web-dist');
const assets=['index.html','style.css','stock.js','app.js'];
const allowed=new Set([...assets,'_headers']);
const config=JSON.parse(await readFile(join(root,'vercel.json'),'utf8'));
const rules=config.headers;
if(!Array.isArray(rules)||rules.length!==1||rules[0].source!=='/(.*)')throw Error('Expected one global hosting header rule.');
const headers=rules[0].headers;
if(!Array.isArray(headers)||!headers.length||new Set(headers.map(h=>h.key.toLowerCase())).size!==headers.length||headers.some(h=>!/^[A-Za-z0-9-]+$/.test(h.key)||typeof h.value!=='string'||/[\r\n]/.test(h.value)))throw Error('Invalid hosting headers.');
const csp=headers.find(h=>h.key.toLowerCase()==='content-security-policy')?.value;
if(!csp?.includes("connect-src 'none'"))throw Error('Network isolation policy missing.');
await mkdir(out,{recursive:true});
const stat=await lstat(out);
if(!stat.isDirectory()||stat.isSymbolicLink())throw Error('Unsafe output directory.');
for(const entry of await readdir(out,{withFileTypes:true})){
 if(!allowed.has(entry.name)||!entry.isFile()||entry.isSymbolicLink())throw Error('Unexpected output entry: '+entry.name+'. Use a clean build directory.');
}
for(const file of assets)await copyFile(join(root,file),join(out,file));
await writeFile(join(out,'_headers'),'/*\n'+headers.map(h=>'  '+h.key+': '+h.value).join('\n')+'\n','utf8');
console.log('Static release: four application files and portable Cloudflare response headers.');
