import React,{useState} from 'react';
import {freezerBatch,freezerUnits,freezerUnitLabel} from '../shared/freezer.js';
import {Snowflake,Plus,Minus,Trash2,MapPin,CalendarDays} from 'lucide-react';

const dateLabel=date=>new Date(date+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
export function FreezerPage({items,busy,open,adjust,today}){
 const [query,setQuery]=useState('');
 const batches=items.map(freezerBatch),stocked=batches.filter(item=>item.quantity>0),finished=batches.filter(item=>item.quantity===0);
 const portions=stocked.reduce((sum,item)=>sum+item.portions,0),quantity=stocked.reduce((sum,item)=>sum+item.quantity,0);
 const matches=item=>[item.title,item.location,item.notes].some(value=>(value||'').toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
 const oldestFirst=(a,b)=>(a.eatBy||'9999').localeCompare(b.eatBy||'9999')||(a.frozenOn||'9999').localeCompare(b.frozenOn||'9999')||a.title.localeCompare(b.title);
 const available=stocked.filter(matches).sort(oldestFirst),used=finished.filter(matches).sort(oldestFirst);
 const card=item=><article className={'paper freezer-batch '+(item.portions===0?'freezer-finished':'')} key={item.id}>
  <span className="tape tape-top" aria-hidden="true"/>
  <div className="freezer-batch-heading"><Snowflake size={21}/><button className="text-button" onClick={()=>open('freezer',item)} aria-label={'Edit batch: '+item.title}>Edit batch</button></div>
  <h2>{item.title}</h2>
  <div className="freezer-quantity"><strong>{item.quantity}</strong><span>{freezerUnitLabel(item)} left</span></div>
  <p className="freezer-serving-count">{item.servingsPerItem} {item.servingsPerItem===1?'serving':'servings'} each · {item.portions} {item.portions===1?'serving':'servings'} total</p>
  {(item.frozenOn||item.location)&&<div className="freezer-batch-details">{item.frozenOn&&<span>Frozen {dateLabel(item.frozenOn)}</span>}{item.location&&<span><MapPin size={15}/>{item.location}</span>}</div>}
  {item.eatBy&&<p className={'freezer-eat-by '+(item.eatBy<today?'past':item.eatBy===today?'today':'')}><CalendarDays size={16}/><span>Eat by {dateLabel(item.eatBy)}{item.eatBy<today?' · Date passed':item.eatBy===today?' · Today':''}</span></p>}
  {item.notes&&<p className="freezer-batch-notes">{item.notes}</p>}
  <div className="freezer-batch-actions"><button className="secondary-button" disabled={busy||item.portions===0} aria-label={'Use one whole '+freezerUnitLabel(item,1)+' of '+item.title} onClick={()=>adjust(item,-1)}><Minus size={16}/>Use 1 {freezerUnitLabel(item,1)}</button><button className="secondary-button" disabled={busy||item.portions+item.servingsPerItem>10000} aria-label={'Add one whole '+freezerUnitLabel(item,1)+' to '+item.title} onClick={()=>adjust(item,1)}><Plus size={16}/>Add 1 {freezerUnitLabel(item,1)}</button></div>
  <button className="secondary-button freezer-plan-button" disabled={busy||item.portions===0} onClick={()=>open('freezerPlan',item)} aria-label={'Plan a meal with '+item.title}><CalendarDays size={17}/>Plan a meal</button>
 </article>;
 return <section className="corkboard full-board freezer-board" aria-label="Freezer inventory">
  <div className="freezer-summary"><div><Snowflake size={22}/><strong>{portions} {portions===1?'serving':'servings'} ready</strong><span>in {quantity} {quantity===1?'item':'items'} across {stocked.length} {stocked.length===1?'batch':'batches'}</span></div><p>A little preparation. An easier day.</p></div>
  <label className="freezer-search">Find something in the freezer<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search meals, drawers or notes…"/></label>
  {available.length?<div className="freezer-grid">{available.map(card)}</div>:<div className="paper freezer-empty"><span className="tape tape-top"/><Snowflake size={32}/><h2>{query.trim()?'No stocked batches match.':finished.length?'Ready for the next batch.':'Good food, tucked away.'}</h2><p>{query.trim()?'Try a different meal or freezer location.':finished.length?'Your finished batches are below. Add a new batch when you’ve cooked something.':'Add your first batch so everyone can see what’s ready, without opening the freezer.'}</p>{!query.trim()&&<button className="primary-button" onClick={()=>open('freezer')}><Plus size={17}/>Add a batch</button>}</div>}
  {used.length>0&&<details className="freezer-used"><summary>Finished batches · {used.length}</summary><div className="freezer-grid">{used.map(card)}</div></details>}
  <p className="freezer-footnote">Batches with an eat-by date appear soonest first, then by frozen-on date. Keep separate batches for different cooking days.</p>
 </section>;
}
export function FreezerModal({item,busy,close,save,remove,Modal}){
 const batch=item.id?freezerBatch(item):{quantity:1,servingsPerItem:2,unit:'container'};
 const [confirm,setConfirm]=useState(false),[quantity,setQuantity]=useState(batch.quantity),[servings,setServings]=useState(batch.servingsPerItem),[unit,setUnit]=useState(batch.unit);
 return <Modal close={close} title={item.id?'Edit freezer batch':'Add a freezer batch'}><form onSubmit={e=>{e.preventDefault();const fields=Object.fromEntries(new FormData(e.currentTarget));save({...fields,quantity:Number(fields.quantity),servingsPerItem:Number(fields.servingsPerItem)});}}>
  <div className="modal-fields"><fieldset disabled={busy}>
   <label>What have you cooked?<input required maxLength={160} name="title" defaultValue={item.title||''} placeholder="Lasagne, soup, a favourite curry…"/></label>
   <label>What are you counting?<select name="unit" value={unit} onChange={e=>setUnit(e.target.value)}>{Object.entries(freezerUnits).map(([value,labels])=><option key={value} value={value}>{labels[1][0].toUpperCase()+labels[1].slice(1)}</option>)}</select></label>
   <div className="form-columns"><label>Whole items left<input type="number" inputMode="numeric" required min="0" max="10000" step="1" name="quantity" value={quantity} onChange={e=>setQuantity(e.target.value)}/></label><label>Servings per item<input type="number" inputMode="numeric" required min="1" max="100" step="1" name="servingsPerItem" value={servings} onChange={e=>setServings(e.target.value)}/></label></div>
   <p className="freezer-pack-summary">{Number(quantity)||0} {freezerUnitLabel({unit,quantity:Number(quantity)||0})} × {Number(servings)||0} {Number(servings)===1?'serving':'servings'} = {(Number(quantity)||0)*(Number(servings)||0)} servings total</p>
   <p className="freezer-plan-hint">Count what you defrost together. One pie serving two people is 1 whole item and 2 servings per item.</p>
   <label><span className="field-label">Frozen on <span className="optional">(optional)</span></span><input type="date" name="frozenOn" defaultValue={item.frozenOn||''}/></label>
   <label><span className="field-label">Eat by <span className="optional">(optional)</span></span><input type="date" name="eatBy" defaultValue={item.eatBy||''}/></label>
   <label><span className="field-label">Where is it? <span className="optional">(optional)</span></span><input maxLength={100} name="location" defaultValue={item.location||''} placeholder="Kitchen freezer, bottom drawer…"/></label>
   <label><span className="field-label">Batch notes <span className="optional">(optional)</span></span><textarea rows={3} maxLength={1000} name="notes" defaultValue={item.notes||''} placeholder="What’s in the tubs, or anything worth remembering…"/></label>
  </fieldset></div>
  <div className="modal-actions">{item.id&&<button type="button" className="delete-button" disabled={busy} onClick={()=>confirm?remove():setConfirm(true)}><Trash2 size={16}/>{confirm?'Confirm delete':'Delete batch'}</button>}<div className="action-spacer"/><button type="button" className="secondary-button" onClick={close}>Cancel</button><button className="primary-button" disabled={busy}>{busy?'Saving…':'Save batch'}</button></div>
 </form></Modal>;
}

export function FreezerPlanModal({item,today,busy,close,save,Modal}){
 const [error,setError]=useState('');
 return <Modal close={close} title="Plan a freezer meal"><form onSubmit={async e=>{e.preventDefault();setError('');const fields=Object.fromEntries(new FormData(e.currentTarget));const result=await save(fields);if(result?.error)setError(result.error);}}>
  <div className="modal-fields"><fieldset disabled={busy}>
   <div className="freezer-plan-summary"><Snowflake size={20}/><div><strong>{item.title}</strong><span>{item.quantity} {freezerUnitLabel(item)} in the freezer · {item.portions} {item.portions===1?'serving':'servings'}</span>{item.eatBy&&<span>Eat by {dateLabel(item.eatBy)}</span>}</div></div>
   <label>Day<input type="date" name="date" required min={today} defaultValue={today}/></label>
   <label>Meal<select name="slot" defaultValue="dinner"><option value="breakfast">Breakfast</option><option value="lunch">Lunch</option><option value="dinner">Dinner</option></select></label>
   <p className="freezer-plan-hint">This adds the meal to your planner. Use one whole item when you take it out of the freezer.</p>
   {error&&<p className="error-banner" role="alert">{error}</p>}
  </fieldset></div>
  <div className="modal-actions"><div className="action-spacer"/><button type="button" className="secondary-button" onClick={close}>Cancel</button><button className="primary-button" disabled={busy}>{busy?'Adding…':'Add to meal plan'}</button></div>
 </form></Modal>;
}
