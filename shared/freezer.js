export const freezerUnits={portion:['portion','portions'],pie:['pie','pies'],tub:['tub','tubs'],bag:['bag','bags'],tray:['tray','trays'],container:['container','containers']};
export function freezerUnitLabel(batch,count=batch.quantity){return (freezerUnits[batch.unit]||freezerUnits.portion)[count===1?0:1];}
// Older batches counted individual servings. Keep those counts as single-serving
// portions until the household explicitly groups them into pies, tubs, etc.
export function freezerBatch(item){
 const quantity=item.quantity??item.portions;
 const servingsPerItem=item.servingsPerItem??1;
 return {...item,quantity,servingsPerItem,unit:item.unit??'portion',portions:quantity*servingsPerItem};
}
