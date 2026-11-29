# My Family

[![Checks](https://github.com/wranglatang/My-Family-Planner/actions/workflows/checks.yml/badge.svg)](https://github.com/wranglatang/My-Family-Planner/actions/workflows/checks.yml) [![Publish](https://github.com/wranglatang/My-Family-Planner/actions/workflows/publish.yml/badge.svg)](https://github.com/wranglatang/My-Family-Planner/actions/workflows/publish.yml)

[Releases](https://github.com/wranglatang/My-Family-Planner/releases) · [Publishing and updates](docs/RELEASING.md) · [Unraid / CA template](deploy/README.md)

A shared family hub with a corkboard, pinned paper, and handwritten notes. Built for a trusted home/Tailscale network, with a responsive interface for laptops, iPhone 15 Pro, and narrow or unfolded phone screens.

## First draft

- **Our board:** the week’s meals, a daily calendar summary, chores, and a pinned note.
- **Meals:** breakfast, lunch, and dinner for every day; empty slots are fine. Navigate weeks and edit any meal.
- **Calendar:** add local plans or connect one private iCal/ICS feed, including Google Calendar’s secret iCal URL. Feed events are read-only; edit them in the source calendar. Supports recurring events, exclusions, and overrides. Feed links remain on the server.
- **Chores:** shared jobs with a person and due date; mark complete or reopen. The chore list spans all dates, independently of the selected meal/calendar week.
- **Notes:** editable sticky notes in four paper colours.
- **Family settings:** change household and member names, connect a calendar, and clear the example board.
- **API:** read/write JSON endpoints for widgets, shortcuts, and home displays.

The initial household names and plans are examples. In Family settings, set your own names and clear the example content before adding real plans. The clear action deletes all current board records while the example flag is set, including changes made to the examples. Calendar connection and family settings remain.

## Run locally

Requires Node.js 24 or later.

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:5173. The API runs on port 3001. Data is saved to `data/family.db`, which is excluded from Git. Fonts are bundled locally; the app does not depend on Google Fonts being available.

```sh
npm test
npm run build
npm start
```

The production server serves the app and API together on port 3001. No external database is needed.

## Docker / Unraid

```sh
docker compose up -d
```

Compose pulls the published image from `ghcr.io/wranglatang/my-family-planner:latest`. To build locally instead, run `docker compose -f compose.yaml -f compose.build.yaml up -d --build`.

Open `http://YOUR-SERVER:3080` on your LAN or Tailscale network. Compose keeps SQLite in a persistent Docker volume, `family-data`. Rebuilding the image does not reset your board. This repository does not configure public hosting, reverse proxies, HTTPS, or Tailscale itself.

For Unraid, use the [supplied template](deploy/my-family.xml) or create a container using these values:

| Setting | Value |
| --- | --- |
| Repository | `ghcr.io/wranglatang/my-family-planner:latest` |
| Network type | Bridge |
| Container port | `3001` / TCP |
| Host port | `3080` (or another unused port) |
| Container data path | `/data` |
| Host data path | `/mnt/user/appdata/my-family` |
| `TZ` | `Europe/London` |
| Web UI | `http://[IP]:[PORT:3001]` |

The Docker image defaults to UID/GID `1000:1000`. The supplied Unraid template overrides this to `99:100`, matching Unraid appdata ownership. A bind-mounted appdata directory must be writable by the selected user. Create and assign that specific directory before starting:

```sh
mkdir -p /mnt/user/appdata/my-family
chown 99:100 /mnt/user/appdata/my-family
```

For a manually configured Unraid container, set Extra Parameters to `--user=99:100`, or assign the appdata directory to `1000:1000` if keeping the image default. Back up the `/data` directory with the container stopped so the SQLite database and journal are consistent.

### Environment

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3001` | Server port inside the container |
| `HOST` | `0.0.0.0` | Server bind address |
| `DATA_DIR` | `/data` in Docker, `./data` locally | Database directory |
| `TZ` | `Europe/London` in Docker | Calendar display and sample-data time zone |
| `SEED_DEMO` | `true` | Set to `false` for a blank first launch; does not alter an existing database |
| `API_TOKEN` | unset | Optional shared household token for all app-data API requests |

By default the app trusts access to your home/Tailscale network. There are no individual accounts. If `API_TOKEN` is set, the browser asks for it and keeps it only for that browser session; API clients send `Authorization: Bearer YOUR_TOKEN`. The health endpoint remains public. Keep the container on your trusted network.

## Calendar connection

In Google Calendar (web), open **Settings → Settings for my calendars → your calendar → Integrate calendar → Secret address in iCal format**. Paste that link in **Family settings → Bring your calendar**. Other providers’ HTTP(S) ICS links work too; `webcal:` links are accepted by the API as HTTPS links.

The app fetches the feed from your server, caches a requested week for five minutes, and refreshes the open board every minute. Refresh in settings bypasses the cache. This is one-way import, not Google OAuth or two-way editing. Calendar errors are shown in the calendar/settings views. Multi-day events currently appear on their start date; recurring occurrence start dates are expanded for the selected week. Recurrence exceptions moved from outside the requested week into it may not appear in this draft. Feeds are limited to 2 MB with a 12-second timeout. Private calendar URLs are sensitive: keep database backups private.

## JSON API

All responses use JSON. There is no browser CORS allowance for other sites. Server-side services and phone shortcuts can use the API directly; a browser widget should use its own backend proxy. Dates are `YYYY-MM-DD`; times are 24-hour `HH:mm` in household time.

| Endpoint | Methods | Response / fields |
| --- | --- | --- |
| `/api/health` | GET | `{ "ok": true, "version": "0.1.0" }` |
| `/api/board?week=2026-11-23` | GET | Family, seven days of meals/local + imported events, all chores, notes, calendar status, appVersion |
| `/api/meals` | GET, POST | `{title, date, slot}`; slot is `breakfast`, `lunch`, or `dinner` |
| `/api/events` | GET, POST | Local plans: `{title, date, time?, member?, detail?, color?}` |
| `/api/chores` | GET, POST | `{title, date, member?, done}` |
| `/api/notes` | GET, POST | `{title, text?, color?}` |
| `/api/{resource}/{id}` | GET, PATCH, DELETE | Read, partially update, or remove a local record |
| `/api/family` | GET, PUT | `{name, members: ["Alex", "Jamie"]}` |
| `/api/calendar?week=2026-11-23` | GET | Imported events and connection status; `&refresh=1` bypasses cache |
| `/api/calendar` | PUT, DELETE | Connect with `{url}` or disconnect; the stored URL is never returned |
| `/api/sample` | DELETE | Clear all board records only while the household is marked as using example data |

`week` defaults to the current Monday. Supply a Monday for conventional week views; any valid date selects seven days from that date. `/api/events` contains local events only; use `/api/board` or `/api/calendar` to include the connected feed. `color` can be `yellow`, `sage`, `blue`, or `peach`. Create returns `201` with the record and generated ID. Duplicate meal slots return `409`. Validation returns `400`; missing records `404`; missing/incorrect access tokens `401`. Deleting returns `{ "ok": true }`.

```sh
# Read a whole board (add the Authorization header only if API_TOKEN is set)
curl http://YOUR-SERVER:3080/api/board

# Plan dinner
curl -X POST http://YOUR-SERVER:3080/api/meals \
  -H 'Content-Type: application/json' \
  -d '{"date":"2026-11-30","slot":"dinner","title":"Homemade pizza"}'

# Complete a chore
curl -X PATCH http://YOUR-SERVER:3080/api/chores/CHORE_ID \
  -H 'Content-Type: application/json' \
  -d '{"done":true}'
```

This first draft has no photo connection, reminders/push notifications, repeated chore scheduling, recipe database, offline sync, or per-person login. The release workflow tests Docker startup, token authentication, and persistence before publication. Back up appdata before applying updates. The public CA listing requires a separate submission and review; see [Unraid / CA setup](deploy/README.md).
