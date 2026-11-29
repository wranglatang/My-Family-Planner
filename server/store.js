import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, openSync, closeSync, unlinkSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomUUID } from 'node:crypto';
export const dateKey = (date = new Date()) => new Intl.DateTimeFormat('en-CA', {timeZone: process.env.TZ || 'Europe/London'}).format(date);
export function monday(key) { const d = new Date(`${key}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0,10); }
export function addDays(key, n) { const d = new Date(`${key}T12:00:00Z`); d.setUTCDate(d.getUTCDate()+n); return d.toISOString().slice(0,10); }
function storageError(path, cause) {
  const identity = typeof process.getuid === 'function' ? `UID ${process.getuid()} / GID ${process.getgid()}` : 'the current process user';
  const error = new Error([
    `My Family cannot open its database at ${JSON.stringify(path)}.`,
    `Running as ${identity}. The data directory and any existing database, -wal and -shm files must be writable by this user.`,
    'Check that the host appdata directory is mapped to /data read-write (or check your custom DATA_DIR).',
    'On Unraid, if appdata belongs to nobody:users (99:100), set Extra Parameters to --user=99:100 in Advanced View, then Apply.',
    'Do not delete the database or make the directory world-writable to fix this error.',
    `Cause: ${cause.message}`
  ].join('\n'), { cause });
  error.code = 'FAMILY_STORAGE_ERROR';
  return error;
}

function openDatabase(path) {
  if (path === ':memory:') return new DatabaseSync(path);
  let probe;
  try {
    const directory = dirname(path);
    mkdirSync(directory, { recursive: true });
    // SQLite needs to create journal files alongside the database. Test an actual
    // write as the effective runtime user; a directory merely existing is not enough.
    probe = `${directory}/.my-family-write-check-${randomUUID()}`;
    const fd = openSync(probe, 'wx', 0o600);
    closeSync(fd);
    for (const file of [path, `${path}-wal`, `${path}-shm`]) {
      if (existsSync(file)) closeSync(openSync(file, 'r+'));
    }
    return new DatabaseSync(path);
  } catch (cause) {
    throw storageError(path, cause);
  } finally {
    if (probe) { try { unlinkSync(probe); } catch {} }
  }
}

export function openStore(path, seed = false) {
  const db = openDatabase(path);
  try {
    db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS records (id TEXT PRIMARY KEY, kind TEXT NOT NULL, data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, data TEXT NOT NULL)');
  } catch (cause) {
    db.close();
    if (path !== ':memory:' && [8, 14].includes(cause.errcode & 255)) throw storageError(path, cause);
    throw cause;
  }
  const all = kind => db.prepare('SELECT data FROM records WHERE kind=? ORDER BY rowid').all(kind).map(r=>JSON.parse(r.data));
  const get = (kind,id) => { const r=db.prepare('SELECT data FROM records WHERE kind=? AND id=?').get(kind,id); return r ? JSON.parse(r.data) : null; };
  const put = (kind, data) => { const item={...data,id:data.id || randomUUID()}; db.prepare('INSERT INTO records VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data').run(item.id,kind,JSON.stringify(item)); return item; };
  const remove = (kind,id) => db.prepare('DELETE FROM records WHERE kind=? AND id=?').run(kind,id).changes;
  const setting = (key, value) => { if(value!==undefined) db.prepare('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET data=excluded.data').run(key,JSON.stringify(value)); const r=db.prepare('SELECT data FROM settings WHERE key=?').get(key); return r ? JSON.parse(r.data) : null; };
  if(!setting('initialized')) {
    setting('family', {name:'Our family',members:seed?['Alex','Jamie','Charlie']:[],sample:seed});
    if(seed) {
      const week=monday(dateKey()), today=dateKey();
      const meals=['Tomato & basil pasta','Chicken fajita night','Salmon & roasted veg','Homemade pizzas','Something from the freezer','Burgers & sweet potato fries','Sunday roast, all the trimmings'];
      meals.forEach((title,i)=>put('meals',{date:addDays(week,i),slot:'dinner',title}));
      put('meals',{date:today,slot:'breakfast',title:'Pancakes & berries'});
      put('events',{title:'A little fresh air',date:today,time:'10:00',member:'Everyone',detail:'A walk in the park',color:'sage'});
      put('events',{title:'Dinner together',date:today,time:'18:00',member:'Everyone',detail:'Around the kitchen table',color:'peach'});
      put('events',{title:'Swimming lesson',date:addDays(week,2),time:'16:30',member:'Charlie',detail:'Remember the swimming bag',color:'blue'});
      [{title:'Put the bins out',member:'Alex',date:today},{title:'Water the plants',member:'Jamie',date:today},{title:'Tidy the toy basket',member:'Charlie',date:today},{title:'Book a dentist appointment',member:'Anyone',date:addDays(today,2)}].forEach(t=>put('chores',{...t,done:false}));
      put('notes',{title:'The little things',text:'More walks. More pancakes. More time together.\n\nLet’s leave a little room for the unplanned.',color:'yellow'});
    }
    setting('initialized',true);
  }
  return {db,all,get,put,remove,setting};
}
