import http from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { timingSafeEqual } from 'node:crypto';
import { openStore, dateKey, monday, addDays } from './store.js';
import { readFeed } from './calendar.js';
import {freezerBatch,freezerUnits} from '../shared/freezer.js';
const APP_VERSION=JSON.parse(readFileSync(new URL('../package.json',import.meta.url),'utf8')).version;
const kinds=['meals','chores','events','notes','freezer'];
function fail(message,status=400){throw Object.assign(new Error(message),{status});}
function string(value,max=500){return typeof value==='string' && value.length<=max;}
function validDate(value){return /^\d{4}-\d{2}-\d{2}$/.test(value || '') && !isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value;}
function validate(kind,b) {
  if(!b || typeof b!=='object' || Array.isArray(b))fail('Expected an object.');
  if(!string(b.title,160) || !b.title.trim())fail('Please add a title (up to 160 characters).');
  const out={title:b.title.trim()};
  if(kind==='freezer'){
    const servings=b.servingsPerItem===undefined?1:b.servingsPerItem;
    if(!Number.isInteger(servings)||servings<1||servings>100)fail('Enter 1 to 100 servings per item.');
    const quantity=b.quantity===undefined?b.portions/servings:b.quantity;
    if(!Number.isInteger(quantity)||quantity<0||quantity>10000||quantity*servings>10000)fail('Enter a whole number of items, with up to 10000 servings in the batch.');
    if(b.portions!==undefined&&b.portions!==quantity*servings)fail('The serving count must match the number of whole items.');
    const unit=b.unit===undefined?'portion':b.unit;
    if(!Object.hasOwn(freezerUnits,unit)||typeof unit!=='string')fail('Choose a portion, pie, tub, bag, tray or container.');
    Object.assign(out,{quantity,servingsPerItem:servings,unit,portions:quantity*servings});
    for(const field of ['frozenOn','eatBy']){
      if(b[field]===undefined||b[field]===null||b[field]==='')out[field]=null;
      else {if(!validDate(b[field]))fail(field==='eatBy'?'Choose a valid eat-by date or leave it empty.':'Choose a valid frozen-on date or leave it empty.');out[field]=b[field];}
    }
    for(const [field,max] of [['location',100],['notes',1000]]){if(!string(b[field]??'',max))fail(field==='location'?'Keep the freezer location under 100 characters.':'Keep batch notes under 1000 characters.');out[field]=(b[field]??'').trim();}
  }
  if(['meals','events'].includes(kind)) {if(!validDate(b.date))fail('Choose a valid date.'); out.date=b.date;}
  if(kind==='chores'){
    if(b.date===undefined || b.date===null || b.date==='') out.date=null;
    else {if(!validDate(b.date))fail('Choose a valid due date or leave it empty.');out.date=b.date;}
  }
  if(kind==='meals'){if(!['breakfast','lunch','dinner'].includes(b.slot))fail('Choose breakfast, lunch, or dinner.');out.slot=b.slot;}
  if(kind==='chores'){if(typeof b.done!=='boolean')fail('done must be true or false.');out.done=b.done;}
  if(['chores','events'].includes(kind)){if(!string(b.member || '',80))fail('Invalid person.');out.member=b.member || 'Anyone';}
  if(kind==='events') {if(b.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(b.time))fail('Choose a valid time.');out.time=b.time||'';if(!string(b.detail||'',1000))fail('Details are too long.');out.detail=b.detail||'';}
  if(kind==='notes'){if(!string(b.text||'',2000))fail('Note is too long.');out.text=b.text||'';}
  if(['notes','events'].includes(kind))out.color=['yellow','sage','blue','peach'].includes(b.color)?b.color:'yellow';
  return out;
}
async function body(req){let content='';for await(const chunk of req){content+=chunk;if(content.length>20000)fail('Request too large.',413);}try{return JSON.parse(content || '{}');}catch{fail('Invalid JSON.');}}
export function createApp({dbPath=process.env.DATA_DIR ? resolve(process.env.DATA_DIR,'family.db') : resolve('data/family.db'),seed=process.env.SEED_DEMO==='true',token=process.env.API_TOKEN || ''}={}) {
  const store=openStore(dbPath,seed); let cache=null;
  async function feed(from,to,refresh=false){const config=store.setting('calendar');if(!config?.url)return {events:[],connected:false};
    if(!refresh && cache && cache.from===from && cache.to===to && Date.now()-cache.at<300000)return cache.result;
    try{const events=await readFeed(config.url,from,to);const result={events,connected:true,syncedAt:new Date().toISOString()};cache={from,to,at:Date.now(),result};return result;}catch{return {events:[],connected:true,error:'Could not refresh the calendar. Check the private link and network connection in settings.'};}}
  const server=http.createServer(async(req,res)=>{
    const url=new URL(req.url,'http://localhost'); const path=url.pathname;
    function json(value,status=200){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(value));}
    try{
      res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
      if(path==='/api/health')return json({ok:true,version:APP_VERSION});
      if(path.startsWith('/api/')){
        if(token){const supplied=(req.headers.authorization || '').replace(/^Bearer /,'');const a=Buffer.from(supplied),b=Buffer.from(token);if(a.length!==b.length || !timingSafeEqual(a,b))return json({error:'Enter your household access token to open the board.'},401);}
        if(req.headers.origin && req.headers.origin!==`http://${req.headers.host}` && req.headers.origin!==`https://${req.headers.host}` && req.headers.origin!=='http://127.0.0.1:5173' && req.headers.origin!=='http://localhost:5173')fail('Origin not allowed.',403);
        const parts=path.split('/').filter(Boolean);const kind=parts[1], id=parts[2];
        const week=url.searchParams.get('week') || monday(dateKey());if(!validDate(week))fail('Invalid week date.');
        if(kind==='board' && req.method==='GET'){const calendar=await feed(week,addDays(week,6));return json({family:store.setting('family'),week,meals:store.all('meals').filter(x=>x.date>=week && x.date<=addDays(week,6)),events:[...store.all('events').filter(x=>x.date>=week && x.date<=addDays(week,6)),...calendar.events].sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)),chores:store.all('chores'),notes:store.all('notes'),freezer:store.all('freezer').map(freezerBatch),calendar:{...calendar,events:undefined},apiVersion:1,appVersion:APP_VERSION});}
        if(kind==='family'){if(req.method==='GET')return json(store.setting('family'));if(req.method==='PUT'){const b=await body(req);if(!string(b.name,60)||!b.name.trim()||!Array.isArray(b.members)||b.members.length>12||b.members.some(x=>!string(x,40)||!x.trim()))fail('Add a family name and up to 12 names.');return json(store.setting('family',{...store.setting('family'),name:b.name.trim(),members:[...new Set(b.members.map(x=>x.trim()))]}));}}
        if(kind==='calendar'){
          if(req.method==='GET')return json(await feed(week,addDays(week,6),url.searchParams.has('refresh')));
          if(req.method==='DELETE'){store.setting('calendar',{});cache=null;return json({ok:true});}
          if(req.method==='PUT'){const b=await body(req);if(!string(b.url,2048)||!b.url)fail('Paste a private iCal URL.');await readFeed(b.url,week,addDays(week,6));store.setting('calendar',{url:b.url});cache=null;return json({connected:true});}
        }
        if(kind==='sample' && req.method==='DELETE'){if(store.setting('family').sample){store.db.exec("DELETE FROM records WHERE kind IN ('meals','events','chores','notes')");store.setting('family',{...store.setting('family'),sample:false});}return json({ok:true});}
        if(kind==='freezer'&&id&&parts[3]==='adjust'&&parts.length===4&&req.method==='POST'){
          const b=await body(req);
          if(!b||typeof b!=='object'||Array.isArray(b))fail('Expected an object.');
          const byItems=Object.hasOwn(b,'deltaItems');
          if(byItems&&Object.hasOwn(b,'delta'))fail('Supply deltaItems or delta, not both.');
          const delta=byItems?b.deltaItems:b.delta;
          if(!Number.isInteger(delta)||delta===0||Math.abs(delta)>10000)fail('Supply a non-zero whole-number change from -10000 to 10000.');
          // Read after receiving the body, then update synchronously so two devices
          // using the last portion cannot overwrite each other or go below zero.
          const stored=store.get(kind,id);if(!stored)fail('Not found.',404);
          const old=freezerBatch(stored),change=byItems?delta:delta/old.servingsPerItem;
          if(!Number.isInteger(change))fail('This batch must be used in whole items. Use deltaItems to adjust pies or containers.');
          const quantity=old.quantity+change,portions=quantity*old.servingsPerItem;
          if(quantity<0)fail('There are not that many items left. Refresh the inventory and try again.',409);
          if(portions>10000)fail('A batch can hold up to 10000 servings.',409);
          return json(store.put(kind,{...old,quantity,portions}));
        }
        if(kinds.includes(kind)){
          if(parts.length>3)return json({error:'Not found.'},404);
          if(req.method==='GET'){const present=item=>kind==='freezer'?freezerBatch(item):item;return id ? (store.get(kind,id)?json(present(store.get(kind,id))):json({error:'Not found'},404)) : json(store.all(kind).map(present));}
          if(req.method==='POST' && !id){const item=validate(kind,await body(req));if(kind==='meals' && store.all(kind).some(x=>x.date===item.date && x.slot===item.slot))fail('A meal already exists in this slot. Edit it instead.',409);return json(store.put(kind,item),201);}
          if(req.method==='PATCH' && id){const old=store.get(kind,id);if(!old)fail('Not found.',404);const changes=await body(req);if(!changes||typeof changes!=='object'||Array.isArray(changes))fail('Expected an object.');const merged={...(kind==='freezer'?freezerBatch(old):old),...changes};if(kind==='freezer'){if(!Object.hasOwn(changes,'portions'))delete merged.portions;else if(!Object.hasOwn(changes,'quantity'))delete merged.quantity;}const item=validate(kind,merged);if(kind==='meals' && store.all(kind).some(x=>x.id!==id && x.date===item.date && x.slot===item.slot))fail('A meal already exists in this slot.',409);return json(store.put(kind,{...item,id}));}
          if(req.method==='DELETE' && id){if(!store.remove(kind,id))fail('Not found.',404);return json({ok:true});}
        }
        return json({error:'Not found.'},404);
      }
      if(!['GET','HEAD'].includes(req.method))return json({error:'Method not allowed.'},405);
      const base=resolve('dist'); let target=resolve(base,'.'+decodeURIComponent(path));
      if(!target.startsWith(base+'/'))target=resolve(base,'index.html');
      if(!existsSync(target) || !extname(target))target=resolve(base,'index.html');
      const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.png':'image/png','.woff2':'font/woff2'};
      res.writeHead(200,{'Content-Type':mime[extname(target)]||'application/octet-stream'});res.end(req.method==='HEAD'?undefined:readFileSync(target));
    }catch(e){json({error:e.status?e.message:'Unable to complete this request. Check the supplied data or try again.'},e.status || 500);}
  });
  return {server,store};
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try {
    const {server}=createApp();
    server.listen(Number(process.env.PORT || 3001),process.env.HOST || '0.0.0.0',()=>console.log(`My Family is ready at http://localhost:${process.env.PORT || 3001}`));
  } catch (error) {
    if(error.code !== 'FAMILY_STORAGE_ERROR') throw error;
    console.error(error.message);
    process.exitCode=1;
  }
}
