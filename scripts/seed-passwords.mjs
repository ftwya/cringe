import {randomBytes} from 'node:crypto';
import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import path from 'node:path';
import {dataDir} from '../src/server/runtime.mjs';

export function seedPassword(account){
  const directory=dataDir();mkdirSync(directory,{recursive:true});
  const filename=path.join(directory,'accounts.private.json');
  const accounts=existsSync(filename)?JSON.parse(readFileSync(filename,'utf8')):{};
  if(!accounts[account]){accounts[account]=randomBytes(24).toString('base64url');writeFileSync(filename,JSON.stringify(accounts,null,2),{mode:0o600});}
  return accounts[account];
}
