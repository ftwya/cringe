import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {isIP} from 'node:net';

export const defaultDataDir=fileURLToPath(new URL('../../.data/',import.meta.url));
export function dataDir(env=process.env){return path.resolve(env.DATA_DIR||defaultDataDir);}
export function runtime(env=process.env){
  const mode=env.APP_MODE||'local';
  if(!['local','presentation'].includes(mode))throw Error('APP_MODE must be local or presentation');
  if(env.NODE_ENV==='production')throw Error('Real production operation is not configured. Use the presentation profile with synthetic data.');
  const port=Number(env.PORT||5173),host=env.HOST||env.IP||'127.0.0.1';
  if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid PORT');
  if(!isIP(host))throw Error('HOST/IP must be a valid bind address');
  let origin=null;
  if(env.PUBLIC_ORIGIN){const u=new URL(env.PUBLIC_ORIGIN);if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('PUBLIC_ORIGIN must be an exact HTTPS origin without a path');origin=u.origin;}
  if(mode==='presentation'&&(!origin||!env.DATA_DIR||dataDir(env)===defaultDataDir))throw Error('Presentation requires PUBLIC_ORIGIN and a separate DATA_DIR');
  if(mode==='local'&&(origin||host!=='127.0.0.1'))throw Error('Public interfaces require APP_MODE=presentation');
  return {mode,port,host,directory:dataDir(env),origin,secureCookies:!!origin,allowedOrigins:origin?[origin]:[`http://127.0.0.1:${port}`,`http://localhost:${port}`]};
}
