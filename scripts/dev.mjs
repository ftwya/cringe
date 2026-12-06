import {enrichSpecialists} from './enrich-specialists.mjs';
import {enrichPresentation} from './enrich-presentation.mjs';
import {installPracticeMedia} from './install-practice-media.mjs';
import {runtime} from '../src/server/runtime.mjs';
import {existsSync,readFileSync} from 'node:fs';
import {createNotificationApi} from '../src/server/notifications.mjs';
import {createSalesApi} from '../src/server/sales.mjs';
import {createInventoryApi} from '../src/server/inventory.mjs';
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { migrate } from './migrate.mjs';
import { createIdentityApi } from '../src/server/identity.mjs';

const config=runtime();
const dataDirectory=config.directory;
mkdirSync(dataDirectory,{recursive:true});
if(config.mode==='presentation'&&(!existsSync(path.join(dataDirectory,'presentation.json'))||JSON.parse(readFileSync(path.join(dataDirectory,'presentation.json'),'utf8')).dataset!=='synthetic-presentation-v1'||!JSON.parse(readFileSync(path.join(dataDirectory,'presentation.json'),'utf8')).complete))throw Error('First prepare a separate presentation database: npm run demo:prepare');
const db=new DatabaseSync(path.join(dataDirectory,'krinzh.sqlite'));
migrate(db);
installPracticeMedia(db,dataDirectory);
if(config.mode==='presentation'){try{enrichPresentation(db);enrichSpecialists(db);}catch(error){console.error('Presentation examples:',error.message);}}
if(config.mode==='presentation'&&db.prepare('SELECT count(*) n FROM users WHERE is_demo!=1').get().n)throw Error('Presentation database must contain synthetic accounts only');
db.prepare('DELETE FROM auth_sessions WHERE expires_at<=?').run(Date.now());
db.prepare('DELETE FROM auth_rate_limits WHERE expires_at<=?').run(Date.now());
const identity=createIdentityApi({db,allowedOrigins:config.allowedOrigins,secureCookies:config.secureCookies,demoMode:true,allowDemoCodes:config.mode==='local',presentation:config.mode==='presentation'});

const notices=createNotificationApi({db}),sales=createSalesApi({db}),inventory=createInventoryApi({db});
const background=setInterval(()=>{try{sales.process();notices.process();inventory.expire();}catch(e){console.error('Local scheduler:',e.message);}},15000);background.unref();
const root = fileURLToPath(new URL('../dist/', import.meta.url));
const types = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.webmanifest':'application/manifest+json' };
const server = http.createServer(async (req,res) => {
  try {
    const url = new URL(req.url,'http://127.0.0.1');
    if(url.pathname==='/healthz'&&req.method==='GET'){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end('{"ok":true}');return;}
    if(config.secureCookies)res.setHeader('Strict-Transport-Security','max-age=86400');
    res.setHeader('Referrer-Policy','same-origin');
    if(await identity(req,res,url))return;
    if (!['GET','HEAD'].includes(req.method)) { res.writeHead(405, {Allow:'GET, HEAD'}); res.end(); return; }
    const requested = decodeURIComponent(url.pathname);
    const filename = path.resolve(root, '.' + (requested==='/'?'/index.html':requested));
    const relative = path.relative(root,filename);
    if (relative.startsWith('..') || path.isAbsolute(relative) || !(await stat(filename)).isFile()) throw new Error('not found');
    const body = await readFile(filename);
    res.writeHead(200, {'Content-Type':types[path.extname(filename)]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' https:; connect-src 'self'; object-src 'none'; worker-src 'self'; manifest-src 'self'; base-uri 'self'; frame-ancestors 'self'"});
    res.end(req.method==='HEAD'?undefined:body);
  } catch { res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});res.end('Не найдено'); }
});
server.requestTimeout=15_000;
server.headersTimeout=10_000;
server.on('error',error=>{console.error(error.code==='EADDRINUSE'?'Port 5173 is already in use. Reuse the running preview or stop it first.':error.message);db.close();process.exitCode=1;});
server.listen(config.port,config.host,()=>console.log(`Local: http://127.0.0.1:${config.port}\nProfile: ${config.mode}. Payments remain simulated.${config.origin?'\nPublic origin configured; HTTPS reverse proxy required.':''}`));
for (const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>server.close(()=>{clearInterval(background);db.close();process.exit(0);}));
