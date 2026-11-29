// Meal planning looks ahead from today rather than back to the start of a calendar week.
export function upcomingMealDays(today, offset = 0) {
  const start = new Date(`${today}T12:00:00Z`);
  start.setUTCDate(start.getUTCDate() + Math.max(0, offset));
  return Array.from({length:7}, (_,index) => {
    const date = new Date(start);
    date.setUTCDate(date.getUTCDate() + index);
    return date.toISOString().slice(0,10);
  });
}

export function formatPlanningRange(start, end) {
  const format = (day, options) => new Intl.DateTimeFormat('en-GB', {timeZone:'UTC',...options}).format(new Date(`${day}T12:00:00Z`));
  const differentMonth = start.slice(0,7) !== end.slice(0,7);
  const differentYear = start.slice(0,4) !== end.slice(0,4);
  return `${format(start,{day:'numeric',...(differentMonth?{month:'short'}:{}),...(differentYear?{year:'numeric'}:{})})} – ${format(end,{day:'numeric',month:'long',year:'numeric'})}`;
}
