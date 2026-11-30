import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pinboardItems} from '../src/pinboard.js';
import {upcomingMealDays} from '../src/planning-dates.js';

test('pinboard shows the first four real meals across all slots in date and meal order',()=>{
 const meals=[
  {id:'later',date:'2026-12-01',slot:'dinner'},
  {id:'dinner',date:'2026-11-30',slot:'dinner'},
  {id:'past',date:'2026-11-29',slot:'lunch'},
  {id:'lunch',date:'2026-11-30',slot:'lunch'},
  {id:'breakfast',date:'2026-11-30',slot:'breakfast'},
  {id:'fifth',date:'2026-12-02',slot:'lunch'},
  {id:'outside',date:'2026-12-07',slot:'lunch'},
 ];
 const result=pinboardItems({meals},upcomingMealDays('2026-11-30'));
 assert.deepEqual(result.items.map(({item})=>item.id),['breakfast','lunch','dinner','later']);
 assert.equal(result.counts.meals,5);
 assert.equal(meals[0].id,'later');
});
test('pinboard mixes categories, leaves out finished jobs and includes undated jobs and imported plans',()=>{
 const result=pinboardItems({
  meals:[{id:'meal',date:'2026-11-30',slot:'lunch'}],
  events:[{id:'late',date:'2026-11-30',time:'18:00'},{id:'feed',date:'2026-11-30',time:'09:00',external:true},{id:'all-day',date:'2026-11-30'},{id:'tomorrow',date:'2026-12-01'}],
  chores:[{id:'done',done:true},{id:'undated',date:null,done:false},{id:'old',date:'2026-11-01',done:false}],
  notes:[{id:'note'}],
 },upcomingMealDays('2026-11-30'));
 assert.deepEqual(result.items.slice(0,4).map(({kind})=>kind),['meals','events','chores','notes']);
 assert.deepEqual(result.items.filter(({kind})=>kind==='events').map(({item})=>item.id),['all-day','feed','late']);
 assert.deepEqual(result.items.filter(({kind})=>kind==='chores').map(({item})=>item.id),['undated','old']);
 assert.deepEqual(result.counts,{meals:1,events:4,chores:2,notes:1});
});
test('pinboard caps jobs and notes without manufacturing empty cards',()=>{
 const result=pinboardItems({chores:Array.from({length:6},(_,id)=>({id,done:false})),notes:Array.from({length:5},(_,id)=>({id}))},upcomingMealDays('2026-11-30'));
 assert.equal(result.items.filter(({kind})=>kind==='chores').length,4);
 assert.equal(result.items.filter(({kind})=>kind==='notes').length,3);
 assert.equal(result.counts.chores,6);
 assert.equal(result.counts.notes,5);
 assert.deepEqual(pinboardItems({},upcomingMealDays('2026-11-30')).items,[]);
});
