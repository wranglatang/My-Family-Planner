import test from 'node:test';
import assert from 'node:assert/strict';
import { readFeed } from './calendar.js';

process.env.TZ = 'Europe/London';
const event = (name, ...lines) => ['BEGIN:VEVENT', 'UID:series', `SUMMARY:${name}`, ...lines, 'END:VEVENT'];
const day = ';VALUE=DATE:';
const london = ';TZID=Europe/London:';

// Include neighbouring weeks so missing, duplicated and out-of-week rows all fail.
async function board(t, lines, monday, weeks) {
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', ...lines, 'END:VCALENDAR', ''].join('\r\n');
  t.mock.method(globalThis, 'fetch', async () => new Response(ics));
  const date = offset => new Date(Date.parse(monday) + offset * 86400000).toISOString().slice(0, 10);
  const rows = [];
  for (let i = -1; i <= weeks; i++) {
    const from = date(i * 7), to = date(i * 7 + 6);
    for (const row of await readFeed('https://synthetic.invalid/feed', from, to)) {
      assert.ok(from <= row.date && row.date <= to, `${row.date} outside ${from} to ${to}`);
      rows.push(row);
    }
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date));
}

for (const [month, monday] of [['01', '2027-01-11'], ['07', '2027-07-12']]) {
  for (const [kind, start, extra] of [
    ['single', '2027', []], ['multi-day', '2027', [`DTEND${day}2027${month}19`]],
    ['yearly', '2015', ['RRULE:FREQ=YEARLY']]
  ]) {
    test(`${kind} all-day in month ${month} shows only its first day`, async t => {
      const rows = await board(t, event(kind, `DTSTART${day}${start}${month}15`, ...extra), monday, 1);
      assert.deepEqual(rows.map(r => [r.date, r.time]), [[`2027-${month}-15`, '']]);
    });
  }
}

test('a moved timed invite without its series appears once', async t => {
  const lines = event('invite', `RECURRENCE-ID${london}20270112T100000`, `DTSTART${london}20270113T100000`);
  const rows = await board(t, lines, '2027-01-11', 1);
  assert.deepEqual(rows.map(r => [r.date, r.time]), [['2027-01-13', '10:00']]);
});

test('a moved all-day invite without its series appears once in the new week', async t => {
  const lines = event('invite', `RECURRENCE-ID${day}20270613`, `DTSTART${day}20270614`);
  const rows = await board(t, lines, '2027-06-14', 1);
  assert.deepEqual(rows.map(r => [r.date, r.time]), [['2027-06-14', '']]);
});

test('two moved invites sharing a UID without their series each appear once', async t => {
  const rows = await board(t, [
    ...event('first', `RECURRENCE-ID${day}20270607`, `DTSTART${day}20270608`),
    ...event('second', `RECURRENCE-ID${day}20270614`, `DTSTART${day}20270615`)
  ], '2027-06-07', 2);
  assert.deepEqual(rows.map(r => [r.date, r.title]), [['2027-06-08', 'first'], ['2027-06-15', 'second']]);
});

for (const dates of [
  ['2027-03-22', '2027-03-29', '2027-04-05'],
  ['2027-10-25', '2027-11-01', '2027-11-08']
]) {
  for (const [kind, suffix, time] of [['all-day', day, ''], ['00:30', london, 'T003000']]) {
    test(`weekly ${kind} across clock change from ${dates[0]}`, async t => {
      const lines = event(kind, `DTSTART${suffix}${dates[0].replaceAll('-', '')}${time}`, 'RRULE:FREQ=WEEKLY;COUNT=3');
      const rows = await board(t, lines, dates[0], 3);
      assert.deepEqual(rows.map(r => r.date), dates);
    });
  }
}

for (const [kind, suffix, time] of [['all-day', day, ''], ['00:30', london, 'T003000']]) {
  test(`${kind}: exclude, move across weeks and cancel`, async t => {
    const at = date => `${suffix}202706${date}${time}`;
    const rows = await board(t, [
      ...event('original', `DTSTART${at('07')}`, 'RRULE:FREQ=WEEKLY;COUNT=5', `EXDATE${at('14')}`),
      ...event('moved', `RECURRENCE-ID${at('21')}`, `DTSTART${at('13')}`),
      ...event('cancelled', `RECURRENCE-ID${at('28')}`, `DTSTART${at('28')}`, 'STATUS:CANCELLED')
    ], '2027-06-07', 5);
    assert.deepEqual(rows.map(r => [r.date, r.title]), [
      ['2027-06-07', 'original'], ['2027-06-13', 'moved'], ['2027-07-05', 'original']
    ]);
  });
}

test('local Monday midnight and Sunday last minute', async t => {
  const rows = await board(t, [
    ...event('first', `DTSTART${london}20270607T000000`),
    ...event('last', `DTSTART${london}20270613T235900`).map(line => line.replace('UID:series', 'UID:last'))
  ], '2027-06-07', 1);
  assert.deepEqual(rows.map(r => [r.date, r.time]), [['2027-06-07', '00:00'], ['2027-06-13', '23:59']]);
});

test('New York Sunday evenings land on household Mondays', async t => {
  const rows = await board(t, event('away', 'DTSTART;TZID=America/New_York:20270606T203000',
    'RRULE:FREQ=WEEKLY;COUNT=2'), '2027-06-07', 2);
  assert.deepEqual(rows.map(r => r.date), ['2027-06-07', '2027-06-14']);
});

const weekly = 'RRULE:FREQ=WEEKLY;COUNT=4';
function checkSeries(name, lines, monday, dates, time = '') {
  test(name, async t => {
    const rows = await board(t, lines, monday, 5);
    assert.deepEqual(rows.map(r => [r.date, r.time]), dates.map(date => [date, time]));
  });
}

for (const dates of [
  ['2027-03-15', '2027-03-22', '2027-03-29', '2027-04-05'],
  ['2027-10-18', '2027-10-25', '2027-11-01', '2027-11-08']
]) {
  const start = dates[0].replaceAll('-', '');
  checkSeries(`Monday stays at 00:30 across clock change from ${dates[0]}`,
    event('repeat', `DTSTART${london}${start}T003000`, weekly), dates[0], dates, '00:30');
}

const sunday = [`DTSTART${london}20270606T233000`, weekly];
checkSeries('summer Sundays at 23:30', event('repeat', ...sunday), '2027-05-31',
  ['2027-06-06', '2027-06-13', '2027-06-20', '2027-06-27'], '23:30');
checkSeries('summer Sundays at 23:30 with one date excluded',
  event('repeat', ...sunday, `EXDATE${london}20270613T233000`), '2027-05-31',
  ['2027-06-06', '2027-06-20', '2027-06-27'], '23:30');

const mondays = event('repeat', `DTSTART${day}20270607`, weekly);
checkSeries('all-day cancellation listed before its series', [
  ...event('repeat', `RECURRENCE-ID${day}20270614`, `DTSTART${day}20270614`, 'STATUS:CANCELLED'),
  ...mondays
], '2027-06-07', ['2027-06-07', '2027-06-21', '2027-06-28']);
checkSeries('all-day summer Mondays', mondays, '2027-06-07',
  ['2027-06-07', '2027-06-14', '2027-06-21', '2027-06-28']);
