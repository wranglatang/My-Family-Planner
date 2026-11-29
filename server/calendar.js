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
  const lower=new Date(from+'T00:00:00Z'), upper=new Date(to+'T23:59:59Z');
  for(const item of Object.values(data)) {
    if(item.type!=='VEVENT' || !item.start || item.status==='CANCELLED')continue;
    let occurrences=item.rrule ? item.rrule.between(lower,upper,true) : [item.start];
    for(const start of occurrences) {
      const day=start.toISOString().slice(0,10);
      if(item.exdate?.[day] || start<lower || start>upper)continue;
      const override=item.recurrences?.[day]; const event=override || item;
      if(event.status==='CANCELLED')continue;
      const actual=override?.start || start;
      const allDay=event.datetype==='date' || event.start.dateOnly;
      const fmt = new Intl.DateTimeFormat('en-CA',{timeZone:process.env.TZ || 'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'});
      events.push({id:`feed-${item.uid}-${day}`,title:String(event.summary || 'Calendar event'),date:allDay?actual.toISOString().slice(0,10):fmt.format(actual),time:allDay?'':new Intl.DateTimeFormat('en-GB',{timeZone:process.env.TZ || 'Europe/London',hour:'2-digit',minute:'2-digit'}).format(actual),detail:String(event.location || ''),member:'Calendar',color:'blue',external:true});
    }
  }
  return events;
}
