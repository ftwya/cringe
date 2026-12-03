import {mkdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {checkRelease,projectRoot} from './check-release.mjs';
const files=checkRelease();mkdirSync(path.join(projectRoot,'release'),{recursive:true});
const output=path.join(projectRoot,'release','krinzh-source-'+new Date().toISOString().replaceAll(':','-')+'.tar.gz');
const result=spawnSync('tar',['-czf',output,'--',...files],{cwd:projectRoot,encoding:'utf8'});
if(result.status!==0)throw Error(result.stderr||'tar is required to package source');
console.log('Source archive (no database, credentials, screenshots or Site metadata): '+output);
