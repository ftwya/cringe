import {mkdirSync,lstatSync,readdirSync,chownSync,realpathSync} from 'node:fs';
import path from 'node:path';

// Match the official Node image's uid/gid. Keep private credentials at mode 0600.
// Existing persistent data is retained; only filesystem ownership changes.
if(process.platform==='linux'&&process.getuid()===0){
  if(process.env.DATA_DIR!=='/data')throw Error('Container DATA_DIR must match the declared /data volume');
  mkdirSync('/data',{recursive:true});
  if(realpathSync('/data')!=='/data')throw Error('Data volume must not be a symbolic link');
  function own(filename){
    const resolved=path.resolve(filename);
    if(resolved!=='/data'&&!resolved.startsWith('/data/'))throw Error('Data path escapes volume');
    const info=lstatSync(resolved);
    if(info.isSymbolicLink())return;
    if(info.isDirectory())for(const name of readdirSync(resolved))own(path.join(resolved,name));
    chownSync(resolved,1000,1000);
  }
  own('/data');
  process.setgid(1000);
  process.setuid(1000);
}
await import('./simple-presentation-access.mjs');
await import('./presentation-start.mjs');
