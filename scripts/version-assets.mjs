import {createHash} from 'node:crypto';
import {readFile, writeFile, readdir} from 'node:fs/promises';

const docs = new URL('../docs/',import.meta.url);
const names = (await readdir(docs)).filter(file => /\.(js|html|css|webmanifest|png|svg)$/.test(file)).sort();
const references = /(['"])(\.\/(?:[^'"?]+\.(?:js|css)|road\.png|car\.svg))(?:\?v=[a-f0-9]{12})?\1/g;
const hash = createHash('sha256');
const files = [];
for (const name of names) {
  const url = new URL(name,docs);
  const data = await readFile(url);
  hash.update(name);
  if (name.endsWith('.png')) { hash.update(data); continue; }
  const source = data.toString().replaceAll('\r\n','\n');
  const normalized = name === 'sw.js' ? source.replace(/^const version = .+$/m,"const version = '';").replace(/^const files = .+$/m,'const files = [];')
    : source.replace(references,'$1$2$1');
  hash.update(normalized);
  files.push({name,url,source,normalized});
}
const version = hash.digest('hex').slice(0,12);
const paths = names.filter(file => file !== 'sw.js').map(file => file + (/\.(js|css)$|^(road\.png|car\.svg)$/.test(file) ? '?v='+version : ''));
const stale = [];
for (const {name,url,source,normalized} of files) {
  const expected = name === 'sw.js' ? normalized.replace("const version = '';", "const version = '"+version+"';")
    .replace('const files = [];','const files = '+JSON.stringify(paths)+';')
    : normalized.replace(references,(_,q,path) => q+path+'?v='+version+q);
  if (source === expected) continue;
  stale.push(name);
  if (process.argv.includes('--write')) await writeFile(url,expected);
}
if (stale.length && !process.argv.includes('--write')) {
  console.error('Stale assets in '+stale.join(', ')+'. Run npm run version:assets.');
  process.exitCode = 1;
} else console.log('Asset version '+version);
