# Birthday mode and wishes wall

On December 14th the home page (`www.pixelmusic.me`) turns into a birthday page: a celebration
banner, the live wishes wall, a "Send a wish" form and a "Give a gift" button (opens the
site's Ko-fi / UPI Support dialog) appear at the top, with a "🎂 Wishes" link in the nav.
Wishes from the Android app's December 14th popup land on the same wall.

## Files

| Path | What it is |
|---|---|
| `birthday/birthday.js` | Decides whether birthday mode is on and builds the section (loaded by `index.html`) |
| `birthday/birthday.css` | Styles for the birthday section, loaded only when it's on |
| `api/wishes.js` | Vercel function: wishes list/add/delete and the birthday mode setting |
| `wishes/admin.html` | Redirects to the unified Material 3 Admin Dashboard (`/admin/#wishes`) |
| `admin/index.html` | Unified Material 3 Admin Dashboard (bot feedback, users, bans, beta, builds, broadcasts & wishes) |
| `api/bot-admin.js` | Vercel server-side proxy forwarding authenticated admin calls to the Telegram Bot Worker |
| `wishes/index.html` | Full wishes wall for the selected birthday, newest first |

`index.html` only has one added line: `<script src="/birthday/birthday.js" defer></script>`.
No build step or npm dependency is needed.

## Local development

Set only `WISHES_ADMIN_PASSWORD` in `.env.local` and run `npm run dev` with Node 20.6+
from the project root. Open http://127.0.0.1:3000/admin/ and enter that password.
Restart the server after changing it. Local wishes and settings persist in
`.pixelmusic-wishes-local.json` in your home folder, separate from hosted data.

To test live bot controls locally too, also set `ADMIN_API_SECRET` (and optionally `BOT_WORKER_URL`) in `.env.local`.

## One-time setup in Vercel

1. **Storage → Upstash for Redis → Connect** to `pixel-music-website` (all environments).
   This adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
2. **Settings → Environment Variables → add `WISHES_ADMIN_PASSWORD`**: this is the admin
   page password. Mark it *Sensitive*. Never commit it to this (public) repo.
3. Redeploy. `https://www.pixelmusic.me/api/wishes` should return `{"count":0,"wishes":[]}`.

## Admin dashboard: `https://www.pixelmusic.me/admin/`

(`/wishes/admin.html` now redirects straight to `/admin/#wishes`.)

To connect the **Bot Admin** tabs (Overview, Feedback, Users, Beta & Bans, Broadcasts, Builds) on Vercel:
1. Set `ADMIN_API_SECRET` on the Cloudflare Worker: `npx wrangler secret put ADMIN_API_SECRET`
2. Add the same `ADMIN_API_SECRET` as a **Sensitive** Environment Variable in Vercel (and optionally `BOT_WORKER_URL`).
3. Redeploy Vercel. Wishes and App Announcements continue to work even before `ADMIN_API_SECRET` is configured.

Shows only a password box until the server accepts the password (kept in memory only;
reloading or **Lock** signs out). 10 wrong passwords from one IP lock that IP out for an hour.

- **Celebration date**: pick any date and **Save date and message**; it repeats every year
  (default December 14th).
- Under **Other members**, enter a name and date and choose **Add member**.
  The optional **Homepage message** appears below the birthday heading for each member, including Anshul. Clear it to restore the default text.
  Enabled names and month/day pairs are public. Edit a member to disable the
  celebration without losing wishes. Use **Manage wishes for** to moderate each wall.
  Additional birthdays are website-only. The Android app still uses Anshul’s date.
- **Birthday mode** (website banner + Android app popup)
  - **Auto** (default): shows birthdays matching the visitor’s local date.
  - **On now**: shows today’s birthday or defaults to Anshul and activates the app popup.
  - **Off**: hidden, even on the celebration date.
  The website updates within about 30 seconds; the app checks at most once an hour and
  shows the popup at most once a day.
- **Delete** permanently removes a wish from the wall and the database. It can't be undone.

- **App announcements**: write a title and message (optional button text + https link and a
  "popup until" date) and **Publish to app**. Every app user gets a system notification within
  a few hours, a popup the first time they open the app afterwards, and the announcement stays
  in the app's announcements inbox (bookmark button on the home screen, with an unread dot).
  **Delete** removes one from the inbox. Up to 30 are kept.

Preview the birthday page on any day, whatever the mode: `https://www.pixelmusic.me/?birthday`

## Moderation

Wishes go live instantly. The API blocks common abusive words (English + Hindi), links,
empty messages and bots (honeypot), and allows 20 wishes per hour per IP.

## Free tier usage

- The app sends one request per wish and never polls.
- The mode and wishes list are cached on Vercel's CDN (15–20 s), so most page views don't run
  the function. Open tabs refresh the wall every 30 s and stop after 20 minutes.
- Each wish costs 4 Redis commands; each uncached read costs 1–3.

## API

```
GET    /api/wishes?member=<id>&limit=4&offset=0    {count, wishes} (defaults to Anshul without member)
POST   /api/wishes             {name?, message, platform?, member?}  -> 201 {wish} | 422 | 429 | 503
DELETE /api/wishes?id=<id>     delete a wish          (Authorization: Bearer <password>)
GET    /api/wishes?admin=1     list, password check   (Authorization: Bearer <password>)
GET    /api/wishes?config=1    {mode, date, members: [{id, name, date, enabled}]}
PUT    /api/wishes?config=1    {mode?, date?, bannerMessage?, member?: {id?, name, date, enabled, bannerMessage?}}         (Authorization: Bearer <password>)
PUT    /api/wishes?announcement=1     publish {title, message, buttonLabel?, buttonUrl?, until?}
DELETE /api/wishes?announcement=<id>  delete an announcement   (both need the password)
```
