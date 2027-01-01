import ical from 'node-ical';
export async function readFeed(url, from, to) {
  const parsed = new URL(url.replace(/^webcal:/,'https:'));
  if(!['http:','https:'].includes(parsed.protocol)) throw new Error('Use an http, https, or webcal calendar link.');
  const response = await fetch(parsed, {signal:AbortSignal.timeout(12000)});
  if(!response.ok) throw new Error(`Calendar returned ${response.status}. Check the private feed link.`);
  const reader=response.body.getReader(); let size=0; const chunks=[];
  for(;;) {const {done,value}=await reader.read(); if(done)break; size+=value.length; if(size>2_000_000){await reader.cancel(); throw new Error('Calendar feed exceeds 2 MB.');} chunks.push(Buffer.from(value));}
  const data=ical.sync.parseICS(Buffer.concat(chunks).toString('utf8'));
  const events=[];
  const timeZone = process.env.TZ || 'Europe/London';
  const dayOf = new Intl.DateTimeFormat('en-CA', { timeZone }).format;
  const timeOf = new Intl.DateTimeFormat('en-GB', { timeZone, hour:'2-digit', minute:'2-digit' }).format;
  // Expand a day either side, then apply the exact household dates, even across DST.
  const lower = new Date(Date.parse(from) - 86400000);
  const upper = new Date(Date.parse(to) + 2 * 86400000);
  for(const item of Object.values(data)) {
    if(item.type!=='VEVENT' || !item.start || item.status==='CANCELLED')continue;
    // node-ical versions use different keys (sometimes two for one override).
    const excluded = new Set(Object.values(item.exdate || {}).map(dayOf));
    const overrides = new Map(Object.values(item.recurrences || {}).map(event => [dayOf(event.recurrenceid), event]));
    function add(event, start, day) {
      if (!start || event.status === 'CANCELLED' || excluded.has(day)) return;
      const date = dayOf(start);
      if (date < from || date > to) return;
      const allDay = event.datetype === 'date' || start.dateOnly;
      events.push({id:`feed-${item.uid}-${day}`,title:String(event.summary || 'Calendar event'),
        date, time:allDay?'':timeOf(start), detail:String(event.location || ''),member:'Calendar',color:'blue',external:true});
    }
    // Without a parent series, node-ical also lists the invite in its own overrides.
    const occurrences = item.rrule ? item.rrule.between(lower,upper,true) : item.recurrenceid ? [] : [item.start];
    for (const start of occurrences) {
      const day = dayOf(start);
      if (!overrides.has(day)) add(item, start, day);
    }
    // A move can enter this week even when its original date is outside the query.
    for (const [day, event] of overrides) add(event, event.start, day);
  }
  return events;
}
