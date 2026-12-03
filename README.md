<p align="center">
  <img src="public/icons/my-family-512-v1.png" alt="My Family Planner icon: a house with a corkboard and notes" width="112" height="112">
</p>

<h1 align="center">My Family Planner</h1>
<p align="center">A little more together.</p>

[![Checks](https://github.com/wranglatang/My-Family-Planner/actions/workflows/checks.yml/badge.svg)](https://github.com/wranglatang/My-Family-Planner/actions/workflows/checks.yml) [![Publish](https://github.com/wranglatang/My-Family-Planner/actions/workflows/publish.yml/badge.svg)](https://github.com/wranglatang/My-Family-Planner/actions/workflows/publish.yml)

A shared family hub for the plans, the plates, and the little things in between. Weekly meals, calendar plans, chores and sticky notes live on a warm corkboard, with everything saved on your own server.

Built for Unraid and trusted home/Tailscale networks. The responsive layout supports laptops, iPhone 15 Pro, and narrow or unfolded phone screens. On smaller planner panels, day cards keep all seven days available without sideways scrolling; larger panels show the full week table. A JSON API lets home displays and phone shortcuts read the same information.

[Releases](https://github.com/wranglatang/My-Family-Planner/releases) · [Unraid template](deploy/my-family.xml) · [Publishing and updates](docs/RELEASING.md) · [Report a problem](https://github.com/wranglatang/My-Family-Planner/issues)

## What’s on the board?

- **Our board:** individual pinned cards show the next four planned meals across all meal types, three upcoming plans, four open chores and three notes. Empty meal slots and completed jobs stay off the dashboard. Tap a card to open it, tick off a chore directly, or use the links to see everything.

- **Meal planner:** breakfast, lunch and dinner for today and the next six days. Past days stay out of the menu; move forward in seven-day blocks and tap **Today** to return.
- **Freezer inventory:** record whole pies, tubs, bags, trays or containers and the servings in each, with optional frozen-on and eat-by dates, drawer/location and notes. For example, 3 pies × 2 servings gives 6 servings total. Use or add a whole pie with one tap, search what’s available, and keep finished batches tucked away. Batches with an eat-by date appear soonest first, followed by their frozen-on date. Tap **Plan a meal** to choose a day and breakfast, lunch or dinner; occupied slots are left unchanged. Planning a meal leaves stock unchanged; tap **Use 1 pie** (or the chosen item type) when you take an item. Existing batches keep their original counts as single-serving portions until you edit them; to regroup six servings into three pies, choose **Pies**, **3 whole items** and **2 servings per item**. [See the freezer preview](docs/images/freezer-inventory.jpg).
- **Family calendar:** opens with today and the next six days. Browse earlier or later seven-day blocks and tap **Today** to return to the week ahead. Add your own plans or connect one private iCal/ICS feed, including Google Calendar. Imported plans are read-only.
- **Chores and jobs:** add a job, choose who it is for, tick it off, and reopen it when needed. Due dates are optional and hidden from the default form; use **Add a due date** only when needed. The list spans all dates.
- **Little notes:** reminders, good ideas and messages on sticky notes in four paper colours.
- **System appearance:** light and dark themes follow each device’s system setting automatically, including the home screen app.
- **Your family:** change the household name and family members in settings.
- **Home integrations:** read and update meals, local plans, chores and notes through the JSON API.

![The My Family pinboard with individual meals, plans, chores and notes](docs/images/family-board.jpg)

*Example content shown. This is an early first-draft application; current limitations are listed below.*

## Install on Unraid

My Family Planner was submitted to Community Applications and **auto-approved on 29 November 2026**. It becomes searchable after a CA catalogue build includes it. You can install the public Docker image immediately, even if CA search has not caught up.

### Community Applications

In Unraid’s **Apps** tab, search for **my-family** and install the entry using `ghcr.io/wranglatang/my-family-planner:latest`. Review the web port, appdata folder and time zone before applying. The [supplied template](deploy/my-family.xml) includes the app icon and all installation fields.

### Install directly

In **Docker → Add Container**, configure:

| Setting | Value |
| --- | --- |
| Name | `my-family` |
| Repository | `ghcr.io/wranglatang/my-family-planner:latest` |
| Network type | `bridge` |
| Host port → container port | `3080` → `3001` / TCP |
| Host path → container path | `/mnt/user/appdata/my-family` → `/data` / read-write |
| Extra Parameters | `--user=99:100 --security-opt=no-new-privileges:true --cap-drop=ALL` |
| Environment: `TZ` | `Europe/London` |
| Environment: `SEED_DEMO` | `false` for an empty board |
| Environment: `API_TOKEN` | Optional shared household access token |
| Template WebUI value | `http://[IP]:[PORT:3001]/` |

The web interface is available at `http://YOUR-UNRAID-IP:3080`. Through Tailscale, use the server’s Tailscale IP or hostname with the same port. Tailscale itself runs separately from this container.

The Unraid template uses UID/GID `99:100` (`nobody:users`). The appdata directory must be writable by that account. If you need to prepare a new directory from the Unraid terminal:

```sh
mkdir -p /mnt/user/appdata/my-family
chown 99:100 /mnt/user/appdata/my-family
```

These commands change only the named directory, not existing files inside it. When moving an existing database, preserve all files and ensure they are writable by the selected container user. The Docker image defaults to `1000:1000` unless you supply the Unraid user override.

See [Unraid deployment details](deploy/README.md) for the raw template URL, appdata guidance and CA status.

## Troubleshooting: unable to open database file

This usually means the container user cannot write to its mapped appdata directory. SQLite must write both the database and journal files in that directory.

For a manual Unraid installation using the standard `nobody:users` appdata owner:

1. Edit **my-family** in Unraid’s Docker tab and enable **Advanced View**.
2. Set **Extra Parameters** to `--user=99:100 --security-opt=no-new-privileges:true --cap-drop=ALL`.
3. Confirm `/mnt/user/appdata/my-family` maps to `/data` with read-write access, then **Apply**.

The image defaults to `node` (`1000:1000`); Unraid appdata commonly belongs to `99:100`. A directory owned by `99:100` with permissions `755` is writable by its owner, but not by the default image user. The CA template already supplies the correct override. A manually created container needs it too.

If the folder uses a different owner, match the container user to that owner or deliberately adjust ownership of this app’s directory and existing database files. Do not delete the database, run the application as root, or set permissions to `777`. If ownership already matches, check for read-only mappings, an incorrect `DATA_DIR`, read-only existing database/journal files, or a full/unavailable appdata disk. The startup log reports the database path and runtime user; it does not automatically change permissions or reset data.

## Install with Docker Compose

Download or clone this repository, then run:

```sh
docker compose up -d
```

Compose pulls the public image and keeps the database in its persistent `family-data` volume. Open `http://YOUR-SERVER:3080` on your LAN or Tailscale network. Compose keeps the image’s default user, `1000:1000`; the named volume is prepared with the correct ownership.

To build your local source instead:

```sh
docker compose -f compose.yaml -f compose.build.yaml up -d --build
```

No external database, public hosting, reverse proxy or cloud account is required. Calendar feeds need outbound access to the calendar provider.

## First launch

1. Open **Family settings** and set the household name and family members. Default names are examples.
2. Add meals, calendar plans, chores and notes as needed.
3. Optionally connect a private calendar feed in settings.

New installations start with an empty board by default, including direct Docker and local development. To try the sample board, set `SEED_DEMO=true` before the first launch. It only seeds a new database; it does not modify an existing one. Turning it off later does not remove previously saved examples or real plans. Local development also starts empty unless you explicitly set `SEED_DEMO=true`.

If you used the example board, **Clear example content** deletes all current meals, local plans, chores and notes, including any you have added while the example flag is set. Family settings and a connected calendar are retained. Clear examples before entering real plans.

## Updates and backups

The `latest` image follows successful releases. On Unraid, use the Docker **Check for Updates** and **Update** controls. A new publication does not force an update or enable automatic updates on your server.

With Compose:

```sh
docker compose pull
docker compose up -d
```

Keep the `/data` mapping or Compose volume unchanged. Before an update, stop the container and back up the complete data directory, including the SQLite database and journal files. Database backups also contain any private calendar feed link.

Numbered images such as `ghcr.io/wranglatang/my-family-planner:0.1.1` let you pin a release. With Compose, set `MY_FAMILY_VERSION=0.1.1` in a local `.env` file. The app footer and `/api/health` show the installed version. See [release and rollback instructions](docs/RELEASING.md) before downgrading, particularly after a future database migration.

## Household access

By default the app trusts access to your home/Tailscale network. There are no individual accounts. Anyone who can reach the app can view and edit the shared board.

If `API_TOKEN` is set, the browser asks for that shared token and keeps it only for the browser session. API clients send `Authorization: Bearer YOUR_TOKEN`. The health endpoint remains public. Keep the container on your trusted network and protect saved container templates and database backups.

## Calendar connection

In Google Calendar on the web, open **Settings → Settings for my calendars → your calendar → Integrate calendar → Secret address in iCal format**. Paste the link into **Family settings → Bring your calendar**. Other providers’ HTTP(S) ICS links work too; the API also accepts `webcal:` links and fetches them over HTTPS.

The server fetches the feed, keeps its private URL out of browser responses, and caches a requested week for five minutes. The open board refreshes every minute; **Refresh** in calendar settings bypasses the cache. Imported events use the server’s `TZ` time zone. Edit imported plans in their source calendar.

This is one-way import, not Google OAuth or two-way editing. Calendar errors appear in the calendar and settings views. Feeds are limited to 2 MB with a 12-second timeout. Recurring events, exclusions and overrides are supported, with the date-range limitations listed below.

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3001` | Server port inside the container |
| `HOST` | `0.0.0.0` | Server bind address |
| `DATA_DIR` | `/data` in Docker, `./data` locally | Database directory |
| `TZ` | `Europe/London` in Docker | Imported calendar and sample-data time zone |
| `SEED_DEMO` | `false` everywhere | Seed example content only on first launch |
| `API_TOKEN` | Unset | Optional shared household token for all app-data API requests |

## iPhone meals widget

Use the [Scriptable daily meals widget](integrations/scriptable/README.md) to put today’s breakfast, lunch and dinner on your Home Screen. It connects to the existing API, supports small, medium and large widgets, and opens the hub when tapped. Run it once in Scriptable to configure the server address and optional household token.

## JSON API

All responses use JSON. There is no browser CORS allowance for other sites. Server-side services and phone shortcuts can use the API directly; a browser widget should use its own backend proxy. Dates are `YYYY-MM-DD`; times are 24-hour `HH:mm` in household time.

| Endpoint | Methods | Response / fields |
| --- | --- | --- |
| `/api/health` | GET | `{ "ok": true, "version": "0.1.1" }` |
| `/api/board?week=2026-11-23` | GET | Family, seven days of meals/local + imported events, all chores, notes and freezer batches, calendar status, appVersion |
| `/api/meals` | GET, POST | `{title, date, slot}`; slot is `breakfast`, `lunch`, or `dinner` |
| `/api/events` | GET, POST | Local plans: `{title, date, time?, member?, detail?, color?}` |
| `/api/chores` | GET, POST | `{title, member?, done, date?}`; omitted, empty or `null` date means no due date |
| `/api/notes` | GET, POST | `{title, text?, color?}` |
| `/api/freezer` | GET, POST | `{title, quantity, servingsPerItem?, unit?, frozenOn?, eatBy?, location?, notes?}`; quantity counts whole items |
| `/api/freezer/{id}/adjust` | POST | `{deltaItems}`; use `-1` to take one whole pie, tub or other item |
| `/api/{resource}/{id}` | GET, PATCH, DELETE | Read, partially update, or remove a local record |
| `/api/family` | GET, PUT | `{name, members: ["Alex", "Jamie"]}` |
| `/api/calendar?week=2026-11-23` | GET | Imported events and connection status; `&refresh=1` bypasses cache |
| `/api/calendar` | PUT, DELETE | Connect with `{url}` or disconnect; the stored URL is never returned |
| `/api/sample` | DELETE | Clear meals, local plans, chores and notes only while the household is marked as using example data; freezer batches are preserved |

`week` defaults to the current Monday. Supply a Monday for conventional week views; any valid date selects seven days from that date. `/api/events` contains local events only; use `/api/board` or `/api/calendar` to include the connected feed. `color` can be `yellow`, `sage`, `blue`, or `peach`. Create returns `201` with the record and generated ID. Duplicate meal slots return `409`. Validation returns `400`; missing records `404`; missing/incorrect access tokens `401`. Deleting returns `{ "ok": true }`.

Freezer batches are included in `/api/board` regardless of the selected week. `quantity` is a whole number of physical items, `servingsPerItem` is a whole number from 1 to 100 (defaults to 1), and `unit` is `portion`, `pie`, `tub`, `bag`, `tray`, or `container` (defaults to `portion`). The API returns `portions` as the calculated total servings: `quantity × servingsPerItem`, with a maximum of 10000 per batch. An omitted, empty or `null` `frozenOn` or `eatBy` means no date; `location` and `notes` default to empty strings.

Use `PATCH /api/freezer/{id}` to edit details or set an absolute item count. For quick use/restock buttons, prefer `POST /api/freezer/{id}/adjust` with `{ "deltaItems": -1 }` or `{ "deltaItems": 1 }`: the server updates whole items and recalculates servings together. Taking more items than remain returns `409` and leaves stock unchanged. Empty batches remain saved as finished batches.

Older batches keep their original serving count as `quantity`, with `servingsPerItem: 1` and `unit: "portion"`; nothing is guessed about how they were packed. Existing clients may still create batches with `{title, portions}`. Legacy `{delta}` adjustments count servings and must be an exact multiple of `servingsPerItem`, so they cannot split a pie. A legacy absolute `PATCH` to `portions` has the same whole-item requirement. When regrouping a batch, send `quantity`, `servingsPerItem` and `unit`; omit `portions` or supply its matching calculated total.

The **Plan a meal** action copies the batch title into a normal meal using `POST /api/meals` with `{title, date, slot}`. It leaves inventory untouched and returns `409` for an occupied slot; it does not create a live link to the batch.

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

## Run and develop locally

Requires Node.js 24 or later.

```sh
npm ci
npm run dev
```

Open [the local preview](http://127.0.0.1:5173). The API runs on port 3001. Data is saved to `data/family.db`, excluded from Git. Fonts and icons are bundled locally.

```sh
npm test
npm run build
npm start
```

The production server serves the app and API together on port 3001. GitHub Actions also tests container startup, access tokens, saved data across container recreation, and Unraid-style appdata permissions.

### Publish a release

From a clean, current `main` branch after merging your changes:

```sh
npm run release -- patch
```

Use `minor` for a new feature release or `major` for breaking changes. The release workflow waits for checks, publishes numbered and `latest` images, and creates a GitHub release. See [the complete release process](docs/RELEASING.md).

### App icon

The icon is a house-shaped corkboard with a checklist and a heart note. The editable [SVG source](public/icons/my-family-v1.svg) and generated [512px PNG](public/icons/my-family-512-v1.png) are included. CA and Unraid use the PNG; the app also supplies a simplified SVG favicon, 192px launcher icon, and 180px Apple touch icon for phone home screens.

After editing the SVG, regenerate the PNGs with:

```sh
npm run icons
```

If replacing published artwork, use a new filename and update the template/profile/manifest links to avoid stale icon caches. The home-screen manifest does not provide offline support.

## Current limitations

- Early first-draft application with one shared household and no per-person permissions.
- One connected calendar feed, imported read-only. Multi-day events appear on their start date. Recurrence exceptions moved from outside the requested week into it may not appear.
- No photo connection, notifications, repeated chore scheduling, recipe database or offline sync.
- CA catalogue refreshes and phone/Unraid icon caches can take time to reflect updated listing artwork.

## Support and license

[Open an issue](https://github.com/wranglatang/My-Family-Planner/issues) with the installed version, device/browser, and steps to reproduce the problem. Do not attach access tokens, private calendar links or a family database.

Released under the [MIT license](LICENSE). Bundled fonts retain their [upstream licenses](public/font-licenses.txt).
