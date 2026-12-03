import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createApp} from './index.js';
async function setup(t,options={}){const app=createApp({dbPath:':memory:',seed:false,...options});await new Promise(r=>app.server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>app.server.close(r));app.store.db.close();});return {...app,request:async(path,method='GET',body,headers={})=>{const res=await fetch(`http://127.0.0.1:${app.server.address().port}/api/${path}`,{method,headers:{'Content-Type':'application/json',...headers},body:body===undefined?undefined:JSON.stringify(body)});return {status:res.status,data:await res.json()};}};}
test('meal changes persist and cannot duplicate a slot',async t=>{const {request}=await setup(t);const meal=await request('meals','POST',{title:'Pasta',date:'2026-11-29',slot:'dinner'});assert.equal(meal.status,201);assert.equal((await request('meals','POST',{title:'Toast',date:'2026-11-29',slot:'dinner'})).status,409);await request('meals/'+meal.data.id,'PATCH',{title:'Pizza'});const board=await request('board?week=2026-11-23');assert.equal(board.data.meals[0].title,'Pizza');assert.equal((await request('board?week=2026-11-30')).data.meals.length,0);assert.equal((await request('meals/'+meal.data.id,'DELETE')).status,200);assert.equal((await request('meals')).data.length,0);});
test('chore completion and validation',async t=>{const {request}=await setup(t);assert.equal((await request('chores','POST',{title:'Bad',date:'2026-02-30',done:false})).status,400);const {data}=await request('chores','POST',{title:'Bins',date:'2026-11-29',member:'Alex',done:false});assert.equal((await request('chores/'+data.id,'PATCH',{done:true})).data.done,true);assert.equal((await request('chores/'+data.id,'PATCH',{done:'yes'})).status,400);assert.equal((await request('events','POST',{title:'Party',date:'2026-11-29',time:'25:99'})).status,400);});
test('optional token protects read and write API; health is public',async t=>{const {request}=await setup(t,{token:'test-secret'});assert.equal((await request('board')).status,401);assert.equal((await request('notes','POST',{title:'Secret'})).status,401);assert.equal((await request('health')).status,200);assert.equal((await request('board','GET',undefined,{Authorization:'Bearer test-secret'})).status,200);});
test('data survives a database reopen',async t=>{const dir=mkdtempSync(join(tmpdir(),'family-test-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));const first=createApp({dbPath:join(dir,'test.db'),seed:false});first.store.put('notes',{title:'Keep me',text:'hello'});first.store.db.close();const second=createApp({dbPath:join(dir,'test.db'),seed:false});assert.equal(second.store.all('notes')[0].title,'Keep me');second.store.db.close();});
test('calendar connects, expands recurrence, keeps URL private, and disconnects',async t=>{const {server,request}=await setup(t);const http=await import('node:http');const feed=http.createServer((req,res)=>res.end('BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:test-1\r\nDTSTART:20261123T100000Z\r\nRRULE:FREQ=DAILY;COUNT=3\r\nSUMMARY:School run\r\nEND:VEVENT\r\nEND:VCALENDAR'));await new Promise(r=>feed.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>feed.close(r)));const url=`http://127.0.0.1:${feed.address().port}/private.ics`;assert.equal((await request('calendar?week=2026-11-23','PUT',{url})).status,200);const board=await request('board?week=2026-11-23');assert.equal(board.data.events.length,3);assert.equal(board.data.events[0].external,true);assert.ok(!JSON.stringify(board.data).includes('private.ics'));await request('calendar','DELETE');assert.equal((await request('board')).data.calendar.connected,false);});
test('new stores are blank by default and examples are an explicit opt-in',async t=>{
 const {openStore}=await import('./store.js');
 const blank=openStore(':memory:');
 assert.equal(blank.all('meals').length,0);
 assert.equal(blank.all('chores').length,0);
 assert.equal(blank.all('events').length,0);
 assert.equal(blank.all('notes').length,0);
 assert.deepEqual(blank.setting('family').members,[]);
 assert.equal(blank.setting('family').sample,false);
 blank.db.close();
 const demo=openStore(':memory:',true);
 assert.ok(demo.all('meals').length>0);
 assert.equal(demo.setting('family').sample,true);
 demo.db.close();
});
test('disabling demo seeding preserves existing plans and notes',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'family-demo-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const path=join(dir,'family.db'), first=createApp({dbPath:path,seed:true});
 first.store.put('notes',{title:'Our own note',text:'Keep this'});
 const counts=first.store.all('meals').length;
 first.store.db.close();
 const next=createApp({dbPath:path,seed:false});
 assert.equal(next.store.all('meals').length,counts);
 assert.ok(next.store.all('notes').some(note=>note.title==='Our own note'));
 next.store.db.close();
});
test('the server does not seed examples when SEED_DEMO is absent',async()=>{
 const {spawnSync}=await import('node:child_process');
 const env={...process.env};delete env.SEED_DEMO;
 const source="import {createApp} from './server/index.js'; const app=createApp({dbPath:':memory:'}); console.log(JSON.stringify({family:app.store.setting('family'),meals:app.store.all('meals'),notes:app.store.all('notes')})); app.store.db.close();";
 const result=spawnSync(process.execPath,['--input-type=module','-e',source],{env,encoding:'utf8'});
 assert.equal(result.status,0,result.stderr);
 const state=JSON.parse(result.stdout);
 assert.equal(state.family.sample,false);
 assert.deepEqual(state.family.members,[]);
 assert.deepEqual(state.meals,[]);
 assert.deepEqual(state.notes,[]);
});
test('a Sunday meal range loads the coming six days and excludes the previous week',async t=>{
 const {request}=await setup(t);
 for(const [date,title] of [['2026-11-23','Old Monday'],['2026-11-28','Yesterday'],['2026-11-29','Today'],['2026-11-30','Coming Monday'],['2026-12-05','Coming Saturday'],['2026-12-06','Next block']]){
  assert.equal((await request('meals','POST',{date,title,slot:'dinner'})).status,201);
 }
 const board=await request('board?week=2026-11-29');
 assert.deepEqual(board.data.meals.map(meal=>meal.title),['Today','Coming Monday','Coming Saturday']);
 // Historical plans remain stored; only their visibility changes.
 assert.equal((await request('meals')).data.length,6);
});
test('calendar ranges return the coming week and can retrieve historical plans',async t=>{
 const {request}=await setup(t);
 for(const [date,title] of [['2026-11-23','Last Monday'],['2026-11-28','Yesterday'],['2026-11-29','Today'],['2026-12-04','Coming Friday'],['2026-12-06','Next block']]){
  assert.equal((await request('events','POST',{date,title,time:'12:00'})).status,201);
 }
 assert.deepEqual((await request('board?week=2026-11-29')).data.events.map(event=>event.title),['Today','Coming Friday']);
 assert.deepEqual((await request('board?week=2026-11-22')).data.events.map(event=>event.title),['Last Monday','Yesterday']);
 assert.equal((await request('events')).data.length,5);
});
test('chores can be created without a deadline, completed, and optionally scheduled',async t=>{
 const {request}=await setup(t);
 const created=await request('chores','POST',{title:'Water the plants',member:'Anyone',done:false});
 assert.equal(created.status,201);
 assert.equal(created.data.date,null);
 const id=created.data.id;
 assert.equal((await request('chores/'+id,'PATCH',{done:true})).data.date,null);
 assert.equal((await request('chores/'+id,'PATCH',{done:false})).data.done,false);
 assert.equal((await request('chores/'+id,'PATCH',{date:'2026-12-05'})).data.date,'2026-12-05');
 assert.equal((await request('chores/'+id,'PATCH',{title:'Water all the plants'})).data.date,'2026-12-05');
 assert.equal((await request('chores/'+id,'PATCH',{date:null})).data.date,null);
 assert.equal((await request('chores/'+id,'PATCH',{date:'2026-02-30'})).status,400);
 assert.equal((await request('chores/'+id,'PATCH',{date:false})).status,400);
 assert.equal((await request('chores/'+id,'GET')).data.title,'Water all the plants');
 const blank=await request('chores','POST',{title:'Tidy up',done:false,date:''});
 assert.equal(blank.status,201);
 assert.equal(blank.data.date,null);
});
test('freezer batches support optional details, stock changes, validation and removal',async t=>{
 const {request}=await setup(t);
 const created=await request('freezer','POST',{title:'Lasagne',quantity:6,frozenOn:'2026-12-03',location:'Bottom drawer',notes:'Two tubs'});
 assert.equal(created.status,201);
 const id=created.data.id;
 assert.equal((await request('freezer/'+id+'/adjust','POST',{deltaItems:-2})).data.quantity,4);
 assert.equal((await request('freezer/'+id+'/adjust','POST',{deltaItems:3})).data.quantity,7);
 const edited=await request('freezer/'+id,'PATCH',{title:'Veg lasagne',frozenOn:null});
 assert.equal(edited.data.quantity,7);
 assert.equal(edited.data.frozenOn,null);
 assert.equal(edited.data.location,'Bottom drawer');
 const board=await request('board?week=2030-01-01');
 assert.equal(board.data.freezer[0].title,'Veg lasagne');
 for(const quantity of [-1,1.5,'2',null,10001])assert.equal((await request('freezer/'+id,'PATCH',{quantity})).status,400);
 for(const delta of [0,1.5,'1',null,10001])assert.equal((await request('freezer/'+id+'/adjust','POST',{delta})).status,400);
 assert.equal((await request('freezer/'+id,'PATCH',{frozenOn:'2026-02-30'})).status,400);
 assert.equal((await request('freezer/'+id,'PATCH',{location:3})).status,400);
 assert.equal((await request('freezer/'+id+'/adjust','POST',{deltaItems:-8})).status,409);
 assert.equal((await request('freezer/'+id+'/adjust','POST',{deltaItems:10000})).status,409);
 assert.equal((await request('freezer/'+id)).data.quantity,7);
 assert.equal((await request('freezer/'+id+'/adjust','POST',{deltaItems:-7})).data.quantity,0);
 assert.equal((await request('freezer/'+id+'/adjust','POST',{deltaItems:1})).data.quantity,1);
 assert.equal((await request('freezer/'+id,'DELETE')).status,200);
 assert.equal((await request('freezer/'+id)).status,404);
 assert.equal((await request('freezer/'+id+'/adjust','POST',{deltaItems:1})).status,404);
 const plain=await request('freezer','POST',{title:'Soup',quantity:2});
 assert.equal(plain.data.frozenOn,null);
 assert.equal(plain.data.location,'');
 assert.equal(plain.data.notes,'');
});
test('two devices cannot both use the last frozen item',async t=>{
 const {request}=await setup(t);
 const {data}=await request('freezer','POST',{title:'Curry',quantity:1});
 const results=await Promise.all([request('freezer/'+data.id+'/adjust','POST',{deltaItems:-1}),request('freezer/'+data.id+'/adjust','POST',{deltaItems:-1})]);
 assert.deepEqual(results.map(result=>result.status).sort(),[200,409]);
 assert.equal((await request('freezer/'+data.id)).data.quantity,0);
});
test('freezer inventory persists, is protected by the token and survives clearing example content',async t=>{
 const {request}=await setup(t,{token:'test-secret',seed:true});
 assert.equal((await request('freezer')).status,401);
 assert.equal((await request('freezer','POST',{title:'Soup',quantity:3})).status,401);
 const auth={Authorization:'Bearer test-secret'};
 const {data}=await request('freezer','POST',{title:'Soup',quantity:3},auth);
 assert.equal((await request('freezer/'+data.id+'/adjust','POST',{deltaItems:-1})).status,401);
 await request('sample','DELETE',undefined,auth);
 assert.equal((await request('freezer','GET',undefined,auth)).data[0].quantity,3);
 const dir=mkdtempSync(join(tmpdir(),'family-freezer-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const path=join(dir,'family.db'),first=createApp({dbPath:path,seed:false});
 first.store.put('freezer',{title:'Keep frozen',quantity:5,frozenOn:null,location:'Garage',notes:''});first.store.db.close();
 const next=createApp({dbPath:path,seed:false});
 assert.equal(next.store.all('freezer')[0].quantity,5);next.store.db.close();
});
test('freezer eat-by dates are optional, validated, retained during use and editable',async t=>{
 const {request}=await setup(t);
 const {data}=await request('freezer','POST',{title:'Soup',quantity:4,frozenOn:'2026-12-03',eatBy:'2027-02-03'});
 const id=data.id;
 assert.equal(data.eatBy,'2027-02-03');
 assert.equal((await request('freezer/'+id+'/adjust','POST',{deltaItems:-1})).data.eatBy,'2027-02-03');
 assert.equal((await request('freezer/'+id,'PATCH',{notes:'Keep date'})).data.eatBy,'2027-02-03');
 for(const eatBy of ['2027-02-30',false,5])assert.equal((await request('freezer/'+id,'PATCH',{eatBy})).status,400);
 assert.equal((await request('freezer/'+id,'GET')).data.eatBy,'2027-02-03');
 assert.equal((await request('freezer/'+id,'PATCH',{eatBy:'2027-03-01'})).data.eatBy,'2027-03-01');
 assert.equal((await request('freezer/'+id,'PATCH',{eatBy:''})).data.eatBy,null);
 assert.equal((await request('freezer/'+id,'PATCH',{eatBy:null})).data.eatBy,null);
 assert.equal((await request('freezer','POST',{title:'No date',quantity:2})).data.eatBy,null);
});
test('a frozen meal can be planned without consuming quantity or replacing another meal',async t=>{
 const {request}=await setup(t);
 const {data:batch}=await request('freezer','POST',{title:'Lasagne',quantity:6,eatBy:'2027-01-01'});
 const plan={title:batch.title,date:'2026-12-04',slot:'lunch'};
 const created=await request('meals','POST',plan);
 assert.equal(created.status,201);
 assert.equal((await request('board?week=2026-12-03')).data.meals[0].title,'Lasagne');
 assert.equal((await request('freezer/'+batch.id)).data.quantity,6);
 assert.equal((await request('meals','POST',{...plan,title:'Another meal'})).status,409);
 assert.equal((await request('meals/'+created.data.id)).data.title,'Lasagne');
 assert.equal((await request('meals','POST',{...plan,date:'2026-12-05',slot:'breakfast'})).status,201);
 assert.equal((await request('freezer/'+batch.id)).data.quantity,6);
});
test('three pies have only an item count and using one leaves two',async t=>{
 const {request}=await setup(t);
 const {data:pie,status}=await request('freezer','POST',{title:'Chicken pies',quantity:3,unit:'pie',eatBy:'2027-01-01'});
 assert.equal(status,201);assert.equal(pie.quantity,3);assert.equal(pie.unit,'pie');
 assert.equal(Object.hasOwn(pie,'portions'),false);assert.equal(Object.hasOwn(pie,'servingsPerItem'),false);
 const used=await request('freezer/'+pie.id+'/adjust','POST',{deltaItems:-1});
 assert.equal(used.data.quantity,2);assert.equal(used.data.eatBy,'2027-01-01');
 assert.equal((await request('freezer/'+pie.id+'/adjust','POST',{deltaItems:1})).data.quantity,3);
 assert.equal((await request('freezer/'+pie.id,'PATCH',{notes:'Keep pies'})).data.quantity,3);
 assert.equal((await request('freezer/'+pie.id,'PATCH',{quantity:1})).data.quantity,1);
 assert.equal((await request('freezer/'+pie.id+'/adjust','POST',{deltaItems:-2})).status,409);
 assert.equal((await request('freezer/'+pie.id+'/adjust','POST',{deltaItems:-1})).data.quantity,0);
 assert.equal((await request('freezer/'+pie.id+'/adjust','POST',{deltaItems:1})).data.quantity,1);
});
test('previous grouped batches preserve physical counts and obsolete fields disappear',async t=>{
 const {request,store}=await setup(t);
 const grouped=store.put('freezer',{title:'Existing pies',quantity:3,servingsPerItem:2,portions:6,unit:'pie',frozenOn:'2026-12-03',eatBy:'2027-01-01',location:'Bottom drawer',notes:'Keep me'});
 const read=(await request('freezer/'+grouped.id)).data;
 assert.equal(read.quantity,3);assert.equal(read.unit,'pie');
 assert.equal(Object.hasOwn(read,'portions'),false);assert.equal(Object.hasOwn(read,'servingsPerItem'),false);
 assert.equal((await request('board')).data.freezer[0].quantity,3);
 assert.equal(store.get('freezer',grouped.id).portions,6);
 const used=(await request('freezer/'+grouped.id+'/adjust','POST',{deltaItems:-1})).data;
 assert.equal(used.quantity,2);assert.equal(used.location,'Bottom drawer');
 assert.equal(Object.hasOwn(store.get('freezer',grouped.id),'portions'),false);
 const oldest=store.put('freezer',{title:'Older batch',portions:6,unit:'portion',location:'Kitchen',notes:''});
 const oldRead=(await request('freezer/'+oldest.id)).data;
 assert.equal(oldRead.quantity,6);assert.equal(oldRead.unit,'item');
 const edited=(await request('freezer/'+oldest.id,'PATCH',{quantity:3,unit:'pie'})).data;
 assert.equal(edited.quantity,3);assert.equal(edited.location,'Kitchen');
 assert.equal(Object.hasOwn(store.get('freezer',oldest.id),'servingsPerItem'),false);
});
test('invalid item counts and obsolete counting fields are rejected without changing stock',async t=>{
 const {request}=await setup(t),batch={title:'Pies',quantity:3,unit:'pie'};
 for(const change of [{quantity:-1},{quantity:1.5},{quantity:'3'},{quantity:null},{quantity:10001},{unit:'unknown'},{unit:'portion'},{servingsPerItem:2},{portions:6}])assert.equal((await request('freezer','POST',{...batch,...change})).status,400);
 const {data}=await request('freezer','POST',batch);
 for(const change of [{deltaItems:0},{deltaItems:1.5},{deltaItems:'1'},{delta:1},{deltaItems:1,delta:1},null])assert.equal((await request('freezer/'+data.id+'/adjust','POST',change)).status,400);
 for(const change of [null,{portions:6},{servingsPerItem:2}])assert.equal((await request('freezer/'+data.id,'PATCH',change)).status,400);
 assert.equal((await request('freezer/'+data.id)).data.quantity,3);
 assert.equal((await request('freezer','POST',{title:'Unlabelled',quantity:2})).data.unit,'item');
});
test('two devices cannot both take the final pie',async t=>{
 const {request}=await setup(t);
 const {data}=await request('freezer','POST',{title:'Last pie',quantity:1,unit:'pie'});
 const results=await Promise.all([request('freezer/'+data.id+'/adjust','POST',{deltaItems:-1}),request('freezer/'+data.id+'/adjust','POST',{deltaItems:-1})]);
 assert.deepEqual(results.map(result=>result.status).sort(),[200,409]);
 assert.equal((await request('freezer/'+data.id)).data.quantity,0);
});
