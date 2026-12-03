export const freezerUnits={item:['item','items'],pie:['pie','pies'],tub:['tub','tubs'],bag:['bag','bags'],tray:['tray','trays'],container:['container','containers']};
export function freezerUnitLabel(batch,count=batch.quantity){return (freezerUnits[batch.unit]||freezerUnits.item)[count===1?0:1];}
// Preserve the physical count from grouped batches. Very old records have only
// a count under `portions`; retain its number without guessing how it was packed.
export function freezerBatch(record){
 const {portions,servingsPerItem,...item}=record;
 return {...item,quantity:item.quantity??portions,unit:Object.hasOwn(freezerUnits,item.unit)?item.unit:'item'};
}
