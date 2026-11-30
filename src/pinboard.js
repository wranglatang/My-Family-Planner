const mealSlots=['breakfast','lunch','dinner'];

// Keep the board small and useful: actual items from the selected seven days,
// with all meal types together and open jobs independent of their due dates.
export function pinboardItems({meals=[],events=[],chores=[],notes=[]},days){
 const inRange=item=>days.includes(item.date);
 const upcomingMeals=meals.filter(inRange).sort((a,b)=>a.date.localeCompare(b.date)||mealSlots.indexOf(a.slot)-mealSlots.indexOf(b.slot));
 const upcomingEvents=events.filter(inRange).sort((a,b)=>a.date.localeCompare(b.date)||(a.time||'').localeCompare(b.time||''));
 const openChores=chores.filter(item=>!item.done);
 const groups=[['meals',upcomingMeals.slice(0,4)],['events',upcomingEvents.slice(0,3)],['chores',openChores.slice(0,4)],['notes',notes.slice(0,3)]];
 const items=[];
 for(let index=0;index<4;index++)for(const [kind,group] of groups)if(group[index])items.push({kind,item:group[index]});
 return {items,counts:{meals:upcomingMeals.length,events:upcomingEvents.length,chores:openChores.length,notes:notes.length}};
}
