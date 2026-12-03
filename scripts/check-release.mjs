import {readdirSync,readFileSync,lstatSync,existsSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
export const releaseEntries=['Dockerfile','.dockerignore','.gitignore','.gitattributes','.env.example','package.json','README.md','start-app.cmd','dist','src','db','scripts','tests','docs'];
export const projectRoot=fileURLToPath(new URL('../',import.meta.url));
export function releaseFiles(){
 const list=[];
 function walk(relative){const filename=path.join(projectRoot,relative);if(!existsSync(filename))return;if(relative.replaceAll('\\','/').startsWith('docs/previews'))return;const stat=lstatSync(filename);if(stat.isSymbolicLink())throw Error('Release cannot contain symbolic links: '+relative);if(stat.isDirectory())for(const n of readdirSync(filename))walk(path.join(relative,n));else list.push(relative.replaceAll('\\','/'));}
 releaseEntries.forEach(walk);return list;
}
export function checkRelease(){
 const files=releaseFiles();
 for(const name of files){
  if(/(?:accounts\.private|\.sqlite|\.pem$|\.key$|\.env$)/.test(name))throw Error('Private file in release: '+name);
  if(!name.endsWith('.png')){const text=readFileSync(path.join(projectRoot,name),'utf8');if(/-----BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY-----/.test(text)||/gh[pousr]_[A-Za-z0-9]{30,}/.test(text))throw Error('Possible secret in '+name);}
  if(/\.(?:mjs|js)$/.test(name)){const result=spawnSync(process.execPath,['--check',name],{cwd:projectRoot,encoding:'utf8'});if(result.status!==0)throw Error(result.stderr);}
 }
 const manifest=JSON.parse(readFileSync(path.join(projectRoot,'dist/manifest.webmanifest'),'utf8'));
 for(const icon of manifest.icons)if(!existsSync(path.join(projectRoot,'dist',icon.src)))throw Error('Missing PWA icon');
 console.log(`Release checked: ${files.length} source files; dist is hand-written source, no bundling required.`);
 return files;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)checkRelease();
