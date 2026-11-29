// Variables used by Scriptable.
// icon-color: deep-brown; icon-glyph: utensils;
// My Family Meals — run once in Scriptable to set up, then add a Home Screen widget.
// Optional widget parameter: breakfast, lunch, or dinner (blank shows all three).
// Settings and access tokens are stored in Keychain, never in this script.

const SETTINGS_KEY = 'my-family-meals.settings.v1';
const SLOTS = ['breakfast', 'lunch', 'dinner'];
const COLORS = {paper:'F8F5EC', ink:'424B38', muted:'858573', accent:'AD5C3D', breakfast:'F4E6AE', lunch:'E1E9D7', dinner:'F1DCCA'};
const fm = FileManager.local();
const cacheFile = fm.joinPath(fm.cacheDirectory(), 'my-family-meals-v1.json');

function normaliseURL(value) {
  const match = String(value || '').trim().match(/^(https?):\/\/(\[[0-9a-f:]+\]|[a-z0-9.-]+)(:\d{1,5})?\/?$/i);
  if (!match || (match[3] && (Number(match[3].slice(1)) < 1 || Number(match[3].slice(1)) > 65535))) {
    throw new Error('Enter just the server address and port, such as http://your-server:3080. Leave off /api and other paths.');
  }
  return match[1].toLowerCase() + '://' + match[2].toLowerCase() + (match[3] || '');
}
function dayKey(date, zone) {
  const parts = new Intl.DateTimeFormat('en-GB', {timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
  const part = name => parts.find(item => item.type === name).value;
  return part('year') + '-' + part('month') + '-' + part('day');
}
function dayLabel(day) {
  return new Intl.DateTimeFormat('en-GB', {timeZone:'UTC',weekday:'short',day:'numeric',month:'short'}).format(new Date(day + 'T12:00:00Z'));
}
function clock(date, zone) {
  return new Intl.DateTimeFormat('en-GB', {timeZone:zone,hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(date));
}
function settings() {
  try {
    if (!Keychain.contains(SETTINGS_KEY)) return null;
    const value = JSON.parse(Keychain.get(SETTINGS_KEY));
    value.url = normaliseURL(value.url);
    dayKey(new Date(), value.zone);
    return value;
  } catch (_) { return null; }
}
function readCache(connection, day) {
  try {
    if (!fm.fileExists(cacheFile)) return null;
    const saved = JSON.parse(fm.readString(cacheFile));
    // Never label yesterday's meals as today's, or reuse another server's cache.
    if (saved.url !== connection.url || saved.zone !== connection.zone || saved.day !== day || !Array.isArray(saved.meals)) return null;
    return saved;
  } catch (_) { return null; }
}
function saveCache(snapshot) {
  try { fm.writeString(cacheFile, JSON.stringify(snapshot)); } catch (_) { /* A cache failure must not hide live data. */ }
}
async function fetchMeals(connection, now) {
  const request = new Request(connection.url + '/api/meals');
  request.timeoutInterval = 10;
  request.headers = {Accept:'application/json'};
  if (connection.token) request.headers.Authorization = 'Bearer ' + connection.token;
  // Use the exact configured origin; never forward a household token to redirects.
  request.onRedirect = () => null;
  const text = await request.loadString();
  const status = request.response && request.response.statusCode;
  if (status === 401 || status === 403) {
    const error = new Error('Access token rejected. Run this script in Scriptable and check Connection settings.');
    error.authentication = true;
    throw error;
  }
  if (status !== 200) throw new Error('Server returned HTTP ' + status + '. Check the address and that the container is running.');
  if (text.length > 2000000) throw new Error('The meal response is too large for this widget.');
  let records;
  try { records = JSON.parse(text); } catch (_) { throw new Error('The address did not return meal data. Use the family hub address, not Unraid’s settings page.'); }
  if (!Array.isArray(records)) throw new Error('This server did not return a meal list.');
  const day = dayKey(now, connection.zone);
  const meals = records.filter(item => item && item.date === day && SLOTS.includes(item.slot) && typeof item.title === 'string')
    .map(item => ({slot:item.slot,title:item.title.slice(0,160)}));
  return {url:connection.url,zone:connection.zone,day,meals,updatedAt:now.toISOString()};
}
async function loadMeals(connection, now) {
  try {
    const snapshot = await fetchMeals(connection, now);
    saveCache(snapshot);
    return {snapshot, offline:false};
  } catch (error) {
    if (error.authentication) {
      try { if (fm.fileExists(cacheFile)) fm.remove(cacheFile); } catch (_) {}
      return {snapshot:null,offline:true,message:error.message};
    }
    const cached = readCache(connection, dayKey(now, connection.zone));
    return {snapshot:cached,offline:true,message:cached ? 'Saved meals · check Tailscale' : 'Connect to Tailscale and run the script to refresh today’s meals.'};
  }
}
async function configure(previous) {
  let draft = previous || {url:'',zone:'Europe/London',token:''};
  for (;;) {
    const alert = new Alert();
    alert.title = 'Connect My Family';
    alert.message = 'Enter the same address you use for the family hub. Connect Tailscale first. The access token is optional; leave it blank if you have not set API_TOKEN on the server.';
    alert.addTextField('http://your-server:3080',draft.url);
    alert.addTextField('Household time zone',draft.zone);
    alert.addSecureTextField('Optional household access token',draft.token);
    alert.addAction('Connect and save');
    alert.addCancelAction('Cancel');
    if (await alert.presentAlert() === -1) return null;
    draft = {url:alert.textFieldValue(0).trim(),zone:alert.textFieldValue(1).trim() || 'Europe/London',token:alert.textFieldValue(2).trim()};
    try {
      draft.url = normaliseURL(draft.url);
      dayKey(new Date(),draft.zone);
      const snapshot = await fetchMeals(draft,new Date());
      Keychain.set(SETTINGS_KEY,JSON.stringify(draft));
      saveCache(snapshot);
      return draft;
    } catch (error) {
      const failure = new Alert();
      failure.title = 'Couldn’t connect';
      failure.message = error.authentication ? error.message : 'Check the server address, time zone, Tailscale connection, and Scriptable’s Local Network permission.\n\n' + error.message;
      failure.addAction('Try again');
      failure.addCancelAction('Cancel');
      if (await failure.presentAlert() === -1) return null;
    }
  }
}
function text(parent,value,size,bold,color,lines) {
  const element = parent.addText(value);
  element.font = bold ? Font.semiboldSystemFont(size) : Font.systemFont(size);
  element.textColor = new Color(color || COLORS.ink);
  element.lineLimit = lines || 1;
  element.minimumScaleFactor = 0.8;
  return element;
}
function buildWidget(connection,result,family,parameter,now) {
  const widget = new ListWidget();
  const small = family === 'small';
  widget.backgroundColor = new Color(COLORS.paper);
  widget.setPadding(small ? 12 : 14,14,12,14);
  // This is a request to iOS, not a guaranteed polling schedule.
  widget.refreshAfterDate = new Date(now.getTime() + 15 * 60 * 1000);
  if (connection) widget.url = connection.url + '/';
  text(widget,'my family',small ? 12 : 14,true,COLORS.accent);
  const day = result.snapshot ? result.snapshot.day : dayKey(now,connection ? connection.zone : 'Europe/London');
  text(widget,dayLabel(day),small ? 10 : 11,false,COLORS.muted);
  widget.addSpacer(small ? 7 : 10);
  if (!connection || (!result.snapshot && result.offline)) {
    text(widget,!connection ? 'Set up your meals widget' : 'Meals unavailable',14,true,COLORS.ink,2);
    widget.addSpacer(5);
    text(widget,!connection ? 'Run this script in Scriptable to connect your hub.' : result.message,11,false,COLORS.muted,4);
    return widget;
  }
  const chosen = SLOTS.includes(parameter) ? [parameter] : SLOTS;
  const meals = result.snapshot.meals;
  if (family === 'medium' && chosen.length === 3) {
    const row = widget.addStack(); row.layoutHorizontally(); row.spacing = 7;
    const screen = Device.screenSize();
    const cardWidth = Math.min(104,Math.max(68,Math.floor((Math.min(screen.width,screen.height) - 112) / 3)));
    for (const slot of chosen) {
      const card = row.addStack(); card.layoutVertically(); card.size = new Size(cardWidth,76);
      card.backgroundColor = new Color(COLORS[slot]); card.cornerRadius = 8; card.setPadding(8,8,7,8);
      text(card,slot[0].toUpperCase()+slot.slice(1),10,true,COLORS.ink);
      card.addSpacer(4);
      text(card,(meals.find(item => item.slot === slot) || {}).title || 'Not planned',12,false,COLORS.ink,3);
    }
  } else {
    for (const slot of chosen) {
      const meal = (meals.find(item => item.slot === slot) || {}).title;
      if (small && chosen.length === 3) {
        const row = widget.addStack(); row.layoutHorizontally(); row.spacing = 6;
        text(row,slot === 'breakfast' ? 'B' : slot === 'lunch' ? 'L' : 'D',11,true,COLORS.accent);
        text(row,meal || 'Not planned',11,false,meal ? COLORS.ink : COLORS.muted,1);
        widget.addSpacer(5);
      } else {
        const card = widget.addStack(); card.layoutVertically(); card.backgroundColor = new Color(COLORS[slot]);
        card.cornerRadius = 9; card.setPadding(10,11,10,11);
        text(card,slot[0].toUpperCase()+slot.slice(1),11,true,COLORS.accent);
        card.addSpacer(4);
        text(card,meal || 'Not planned',family === 'large' ? 17 : 14,false,COLORS.ink,chosen.length === 1 ? 4 : 2);
        widget.addSpacer(7);
      }
    }
  }
  widget.addSpacer();
  text(widget,(result.offline ? 'Saved · ' : 'Updated ') + clock(result.snapshot.updatedAt,connection.zone),9,false,COLORS.muted);
  return widget;
}
async function main() {
  let connection = settings();
  let family = config.widgetFamily || 'medium';
  if (config.runsInApp) {
    if (!connection) connection = await configure(null);
    else {
      const menu = new Alert(); menu.title = 'My Family Meals';
      menu.addAction('Preview medium');menu.addAction('Preview small');menu.addAction('Preview large');menu.addAction('Connection settings');menu.addCancelAction('Cancel');
      const action = await menu.presentSheet();
      if (action === -1) return;
      if (action === 3) { const changed = await configure(connection); if (!changed) return; connection = changed; }
      else family = ['medium','small','large'][action];
    }
    if (!connection) return;
  }
  const now = new Date();
  const result = connection ? await loadMeals(connection,now) : {snapshot:null,offline:false};
  const parameter = String(args.widgetParameter || '').trim().toLowerCase();
  const widget = buildWidget(connection,result,family,parameter,now);
  Script.setWidget(widget);
  if (config.runsInApp) {
    if (family === 'small') await widget.presentSmall();
    else if (family === 'large') await widget.presentLarge();
    else await widget.presentMedium();
  }
}
await main();
Script.complete();
