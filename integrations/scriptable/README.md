# Daily meals widget for Scriptable

A Home Screen widget for breakfast, lunch and dinner from your My Family hub. It uses the existing `/api/meals` endpoint and works with current published app versions; no container update is required.

## Install on your iPhone

1. Open [My Family Meals.js](https://raw.githubusercontent.com/wranglatang/My-Family-Planner/main/integrations/scriptable/My%20Family%20Meals.js) and copy the entire script. In Scriptable, tap **+**, paste it, and name it **My Family Meals**. Alternatively, save the `.js` file in your iCloud Drive **Scriptable** folder if you use Scriptable’s iCloud storage.
2. Connect to your home network or enable Tailscale. Run the script inside Scriptable.
3. Enter the family hub’s address, including port `3080`, such as `http://your-server:3080`. Use the app address, not Unraid’s settings address. Keep the time zone as `Europe/London` unless your household uses another zone. Supply the household token only if you set `API_TOKEN` on your server. Tap **Connect and save**.
4. Allow Local Network access if iOS asks. A medium widget preview opens after a successful connection.
5. Long-press your Home Screen, add a **Scriptable** widget, and choose the **medium** size. Edit the widget and select the **My Family Meals** script. Leave **Parameter** blank to show all three meals.

The standard copy in GitHub deliberately has no private server hostname or access token. A personalised copy supplied in chat may prefill your server address; it still asks you to confirm the connection.

Scriptable’s [first-widget guide](https://scriptable.app/docs/first-widget/) describes creating a script and choosing it in the Home Screen widget.

## What it shows

- **Medium:** three coloured paper cards for breakfast, lunch and dinner.
- **Small:** a compact list of the same three meals, marked B/L/D. Longer names may be truncated; use medium or large for more space.
- **Large:** a vertical stack of three meal cards with larger text.
- **Single meal:** set the widget’s Parameter to `breakfast`, `lunch`, or `dinner` for just that meal.
- **Unplanned meals:** “Not planned”, rather than invented or demo content.
- **Tap:** opens the family hub in your browser.
- **Footer:** the last successful refresh time. “Saved” indicates cached data while the connection is unavailable.

The day is calculated in the configured household time zone, even if your phone is travelling. This is independent of the phone’s time zone. Keep it consistent with the server’s `TZ` setting.

## Refresh and offline behaviour

The script requests a refresh after 15 minutes. **iOS decides when widgets actually run**, so it is not a guaranteed 15-minute update schedule. This is documented by [Scriptable’s ListWidget reference](https://docs.scriptable.app/listwidget/#refreshafterdate). Open the script in Scriptable to fetch a fresh preview when troubleshooting.

If the request fails, the widget can show the last successfully saved meals for the **same day, server and time zone**, labelled “Saved”. It never presents yesterday’s cached meals as today’s. Without a suitable cache, it asks you to reconnect. An authentication rejection clears the cache rather than continuing to show cached information.

Tailscale must be connected when the widget fetches data away from home. Keep the server URL consistent between home and away; your server’s Tailscale address is useful for that.

## Change the connection

Run the script inside Scriptable and select **Connection settings**. Existing connections also offer previews in small, medium or large sizes.

The address, time zone and optional token are stored in [Scriptable’s Keychain](https://scriptable.app/docs/reference/keychain/). They are not written into the shared source file. The offline cache uses local storage and contains only the selected day’s meal names, server address, time zone and timestamp—not the token. The script reads meals only; it does not fetch calendars, chores or notes, and it does not edit the board.

## Troubleshooting

- **Cannot connect:** first open the same hub address in Safari on your phone. Check Tailscale, port `3080`, and that the container is running. If iOS offers a Local Network permission for Scriptable, allow it in Settings.
- **Access token rejected:** update Connection settings with the token configured on your server. Leave the field blank if your server has no token.
- **Not planned:** add a meal for today in the family hub. No data needs to be re-entered into the widget.
- **Stale widget:** check the footer and network connection, then run the script in Scriptable. iOS may delay background updates, particularly in Low Power Mode.
- **Wrong day:** set the household time zone to match the server.
- **Script source opens as text:** copy all of it into a new Scriptable script; the `.js` format is the source, not an App Store installation.

Only standard small, medium and large Home Screen widgets are targeted. Native Scriptable rendering and your phone’s final text sizing should be checked in the in-app preview; the repository tests exercise data filtering, time zones, authentication, caching and layout-building code using Scriptable API stand-ins.
