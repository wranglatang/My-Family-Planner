import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../integrations/scriptable/My Family Meals.js',import.meta.url),'utf8');
const connection={url:'http://family.test:3080',zone:'Europe/London',token:'test-household-token'};
async function run({records=[],status=200,offline=false,cache=null,configured=true,now='2026-11-29T12:00:00Z',parameter='',family='medium'}={}){
 const files=new Map(cache?[['cache/my-family-meals-v1.json',JSON.stringify(cache)]]:[]),requests=[],texts=[];
 let widget;
 class Stack{addText(value){texts.push(value);return {};}addSpacer(){}addStack(){return new Stack();}layoutHorizontally(){}layoutVertically(){}setPadding(){}}
 class Widget extends Stack{}
 class FixedDate extends Date{constructor(...args){super(...(args.length?args:[now]));}static now(){return new Date(now).getTime();}}
 const context=vm.createContext({
  Date:FixedDate,Intl,JSON,String,Number,Math,Error,
  FileManager:{local:()=>({joinPath:(a,b)=>a+'/'+b,cacheDirectory:()=> 'cache',fileExists:p=>files.has(p),readString:p=>files.get(p),writeString:(p,v)=>files.set(p,v),remove:p=>files.delete(p)})},
  Keychain:{contains:()=>configured,get:()=>JSON.stringify(connection)},
  Request:class {constructor(url){this.url=url;requests.push(this);}async loadString(){if(offline)throw Error('Offline');this.response={statusCode:status};return JSON.stringify(records);}},
  ListWidget:Widget,Color:class{},Size:class{},Font:{systemFont:()=>({}),semiboldSystemFont:()=>({})},Device:{screenSize:()=>({width:393,height:852})},
  Script:{setWidget:value=>{widget=value;},complete:()=>{}},config:{runsInApp:false,widgetFamily:family},args:{widgetParameter:parameter}
 });
 await new vm.Script('(async()=>{'+source+'})()').runInContext(context);
 return {texts,requests,files,widget};
}
const todayMeals=[{date:'2026-11-29',slot:'dinner',title:'Roast dinner'},{date:'2026-11-30',slot:'dinner',title:'Tomorrow’s pasta'}];
test('Scriptable fetches meals only, authenticates, and selects the household day',async()=>{
 const state=await run({records:todayMeals});
 assert.ok(state.texts.includes('Roast dinner'));
 assert.ok(!state.texts.includes('Tomorrow’s pasta'));
 assert.equal(state.requests[0].url,connection.url+'/api/meals');
 assert.equal(state.requests[0].headers.Authorization,'Bearer '+connection.token);
 assert.equal(state.requests[0].onRedirect({url:'http://other.test'}),null);
 assert.ok(![...state.files.values()].some(value=>value.includes(connection.token)));
 assert.equal(state.widget.url,connection.url+'/');
});
test('Scriptable uses London summer time rather than UTC for today',async()=>{
 const state=await run({now:'2026-07-12T23:30:00Z',records:[{date:'2026-07-13',slot:'breakfast',title:'Monday porridge'},{date:'2026-07-12',slot:'breakfast',title:'Sunday toast'}]});
 assert.ok(state.texts.includes('Monday porridge'));
 assert.ok(!state.texts.includes('Sunday toast'));
});
test('Scriptable offline cache is limited to the same day and connection',async()=>{
 const cache={...connection,token:undefined,day:'2026-11-29',meals:[{slot:'dinner',title:'Saved roast'}],updatedAt:'2026-11-29T10:00:00Z'};
 const current=await run({offline:true,cache});
 assert.ok(current.texts.includes('Saved roast'));
 assert.ok(current.texts.some(value=>value.startsWith('Saved ·')));
 for(const changed of [{day:'2026-11-28'},{url:'http://another.test'},{zone:'America/New_York'}]){
  const stale=await run({offline:true,cache:{...cache,...changed}});
  assert.ok(!stale.texts.includes('Saved roast'));
  assert.ok(stale.texts.includes('Meals unavailable'));
 }
});
test('Scriptable does not display cached meals after an authentication failure',async()=>{
 const cache={...connection,day:'2026-11-29',meals:[{slot:'dinner',title:'Private cached meal'}],updatedAt:'2026-11-29T10:00:00Z'};
 const state=await run({status:401,cache});
 assert.ok(!state.texts.includes('Private cached meal'));
 assert.ok(state.texts.some(value=>value.includes('Access token rejected')));
 assert.equal(state.files.size,0);
});
test('Scriptable distinguishes a blank meal plan from being unconfigured',async()=>{
 const empty=await run({records:[]});
 assert.equal(empty.texts.filter(value=>value==='Not planned').length,3);
 const setup=await run({configured:false});
 assert.equal(setup.requests.length,0);
 assert.ok(setup.texts.includes('Set up your meals widget'));
});
test('Scriptable supports a dinner-only widget and compact/large layouts',async()=>{
 const selected=await run({records:todayMeals,parameter:'dinner'});
 assert.ok(selected.texts.includes('Dinner'));
 assert.ok(!selected.texts.includes('Breakfast'));
 for(const family of ['small','large']){
  const state=await run({records:todayMeals,family});
  assert.ok(state.texts.includes('Roast dinner'));
 }
});
