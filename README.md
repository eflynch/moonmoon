# Moon Moon Farm — moonmoon.fyi

House website for the Moon Moon Farm co-op.

| Path | What | Who can see it |
| --- | --- | --- |
| `/` | Public landing page (`src/app/public/landing.tsx`) | Everyone |
| `/page/:slug` | A wiki page that a housemate made public | Everyone |
| `/space/:username` | Someone's own page, if they made it public | Everyone |
| `/house` | House home: the wiki's `home` page + recent changes | Housemates |
| `/house/wiki` | Wiki index, `/house/wiki/:slug`, `…/edit`, `…/history` | Housemates |
| `/house/calendar` | The house's Google Calendar, view-only | Housemates |
| `/house/files` | Every uploaded image and song, where it's used, and a delete button | Housemates |
| `/house/spaces` | Every housemate's own page ("space"), public or not, and guests' public ones | Housemates |
| `/house/my-space` | Edit your own space: tiles, pictures, colours, and whether it's public | Housemates |
| `/house/username` | Pick your username: the name on your edits and the address of your space | Housemates |
| `/house/invite`, `/myspace/invite` | Use your one invite, or cancel it | Housemates, guests |
| `/house/people` | Add and remove housemates; remove, restore and unpublish guests | Admins |
| `/api/*` | House API (Pages Functions in `functions/`) | Housemates |
| `/myspace` | Your own space, and editing it, for people outside the house | Guests |
| `/guest-api/*` | API for guests: their own space, username and files | Guests |
| `/open/*` | Read-only API for public pages and spaces | Everyone |

Everything runs on Cloudflare:

- **Pages** hosts the static React build and runs `functions/` as the API.
- **D1** (SQLite) stores the wiki: `pages` holds the current text, `revisions` keeps every saved version. `usernames` maps each email to the name its owner picked; edits are stored by email, so a new name shows on old edits too. `spaces` holds each housemate's own page (its tiles and colours as JSON), without history. The schema is in `migrations/`.
- **R2** stores images added to wiki pages, and spaces' images and songs, in the `moonmoon-images` bucket. They are served through `/api/images/*`, so only housemates can see them. Songs are MP3s or M4As served through `/api/audio/*`, and are deleted when their owner takes them off their space. Files that were uploaded but never saved stay until someone deletes them at `/house/files`. Keep the bucket itself private. Deleting an image is permanent; old revisions that used it show a broken image.
- **Access** (Zero Trust) puts a login in front of `/house*` and `/api/*`. Whoever is in the "Housemates" Access rule group is a housemate; the app has no accounts of its own. Admins (`ADMIN_EMAILS`) edit that group from `/house/people`. As a second line of defense, the API also checks the Access JWT itself (`server/access.ts`).

Deleting a page keeps its revisions. Deleted pages are listed at the bottom of `/house/wiki` and can be restored from their history. The `home` page can't be deleted.

Wiki pages are private to the house until a housemate presses "Make public" on one. Its first image is the picture on its landing page card. Any housemate can do that or undo it, and edits to a public page show right away. In a public page, `[[links]]` to private pages and spaces become plain text. A page that is deleted and restored starts out private.

`[[username]]` links to that housemate's space, in wiki pages and in spaces. A wiki page with the same name comes first.

Spaces are private to the house until their owner ticks "Show on the public site"; then the landing page links to them. `/open/*` is deliberately outside Access, so its code must only return public pages and spaces, and never emails. It serves an uploaded image only if one of those uses it, and strips the metadata (such as GPS location) from JPEGs. Songs work the same way. Housemates have a small moon on their picture, there and on the landing page.

Guests are people outside the house who can have a space and nothing else. Only they can see their space until they publish it. They can store up to 200 MB, and files they stop using are deleted when they next save. Everyone, housemate or guest, can invite one guest, ever. Until that person first signs in, the invite can be cancelled and used again. There can be 30 guests (`MAX_GUESTS`), counting those who haven't signed in yet. Adding a guest at `/house/people` makes them a housemate. Removing a housemate there makes them a guest, even if there are 30, and leaves their space as it was; but while it's unpublished, housemates can't see it any more. Removing a guest unpublishes their space and stops them signing in, but doesn't affect whoever they invited or give anyone an invite back.

Saves use optimistic concurrency. The editor sends the version it started from. If someone saved in the meantime, the API answers `409`, and the editor shows the other person's text so you can merge by hand.

## Local development

```sh
npm install
cp .dev.vars.example .dev.vars   # sets DEV_USER_EMAIL
npm run db:migrate:local         # create the local D1 database
npm run dev                      # API on :8788, app on http://localhost:4300
```

Access doesn't exist locally. In its place, `DEV_USER_EMAIL` in `.dev.vars` signs every request in as that address. The calendar shows sample events. The People page edits a made-up list that resets when the dev server reloads. To be a guest instead, add a row for that address to the local `guests` table; `/api` then refuses it and `/guest-api` accepts it. `.dev.vars` is never deployed; don't set that variable in Cloudflare.

`wrangler pages dev` (4.x) doesn't take bindings from `wrangler.toml`, so the `dev:api` script passes `--d1 DB=…` and `--r2 IMAGES=…` explicitly. The id must match `preview_database_id` in `wrangler.toml`, which is where the local migrations were applied.

Other scripts:

- `npm test`: unit tests.
- `npm run typecheck`: type-check the app and the API code.

## One-time setup

1. **DNS.** Add `moonmoon.fyi` to your Cloudflare account and point the registrar's nameservers at Cloudflare.
2. **Database.** Run this:
   ```sh
   npx wrangler login
   npx wrangler d1 create moonmoon
   ```
   Then paste the printed `database_id` into `wrangler.toml`.
3. **Image bucket.** Enable R2 in the Cloudflare dashboard, then run `npx wrangler r2 bucket create moonmoon-images`.
4. **Pages project.** Run `npx wrangler pages project create moonmoon --production-branch main`. Then, in the dashboard, go to Workers & Pages → moonmoon → Custom domains and add `moonmoon.fyi` (optionally `www.moonmoon.fyi` too).
5. **Access.** In Zero Trust:
   1. Under Settings → Authentication, add the **One-time PIN** login method. Optionally add Google as well.
   2. Under Access → Applications, add a **Self-hosted** application named "Moon Moon Farm house" with these destinations: `moonmoon.fyi/house`, `moonmoon.fyi/house/*` and `moonmoon.fyi/api/*`.
   3. Create a **rule group** named "Housemates" with the Include rule "Emails", listing at least the admins. Give the application an **Allow** policy whose only Include rule is that group. Don't also list emails in the policy itself: the site can't see or remove those.
   4. Copy the application's **AUD tag** and your **team domain** (`<team>.cloudflareaccess.com`) into `ACCESS_AUD` and `ACCESS_TEAM_DOMAIN` in `wrangler.toml`.

   The API refuses every request until both values are set.
6. **People page.** Put your account id and the rule group's id into `CF_ACCOUNT_ID` and `ACCESS_GROUP_ID` in `wrangler.toml`. Create an API token for this account with only **Access: Groups → Edit** and **Access: Organizations → Revoke**. (If removing someone reports that they couldn't be signed out, the token needs **Access: Organizations → Edit** instead.) Then:
   ```sh
   npx wrangler pages secret put CF_API_TOKEN --project-name moonmoon
   npx wrangler pages secret put ADMIN_EMAILS --project-name moonmoon   # comma-separated
   ```
7. **Guests** (optional; the site works without them). In Zero Trust:
   1. Create a rule group named "Guests" with the Include rule "Emails", listing an admin. The site replaces this group's Include rules with its own guest list plus the admins, so don't edit them by hand.
   2. Add a second **Self-hosted** application named "Moon Moon Farm guests" with these destinations: `moonmoon.fyi/myspace`, `moonmoon.fyi/myspace/*` and `moonmoon.fyi/guest-api/*`. Give it an **Allow** policy whose only Include rule is the "Guests" group. Never add that group to the house application.
   3. Put the new application's AUD tag and the new group's id into `ACCESS_GUEST_AUD` and `ACCESS_GUEST_GROUP_ID` in `wrangler.toml`.
   4. Turn on seat expiration. Guests use up the plan's seats too, and when those run out nobody new can sign in, housemates included.
8. **Calendar** (optional; the site works without it).
   1. In [Google Cloud](https://console.cloud.google.com/), create a project and enable the **Google Calendar API**.
   2. Under IAM & Admin → Service Accounts, create a service account. It needs no roles. Under its Keys tab, add a **JSON** key and download it. If Google says key creation is blocked, your Google organization forbids it; use a project under a personal account.
   3. In Google Calendar, open the house calendar's settings and share it with the service account's email address, with permission **See all event details**. Copy the **Calendar ID** from "Integrate calendar".
   4. Run:
      ```sh
      npx wrangler pages secret put GOOGLE_SERVICE_ACCOUNT_KEY --project-name moonmoon < path/to/key.json
      npx wrangler pages secret put GOOGLE_CALENDAR_ID --project-name moonmoon
      ```
      Then delete the downloaded key file. Never commit it.
9. **Links in the navbar** (optional). Each appears once its secret is set. Run these and paste the link when asked:
   ```sh
   npx wrangler pages secret put EXPENSES_URL --project-name moonmoon   # the house's Spliit group
   npx wrangler pages secret put DRIVE_URL --project-name moonmoon      # the shared Google Drive folder
   ```
   Keep the links out of git: anyone with the Spliit link can open the group. (Spliit doesn't allow being embedded in other sites.)
10. Deploy (below). Then check Workers & Pages → moonmoon → Settings → Bindings: there should be `DB` and `IMAGES` bindings and the two `ACCESS_*` variables.

**Adding or removing a housemate:** an admin does it at `/house/people`; someone who's removed becomes a guest, and can be removed as a guest too. Adding someone to the rule group in the Cloudflare dashboard works too, except for someone with a row in the `guests` table: the house API refuses them until that row is gone. Don't remove people there: they'd keep their moon and public space with no way to change them.

**Changing who is an admin:** set the `ADMIN_EMAILS` secret again and redeploy. An admin must also be in the rule group to sign in.

## Deploy

```sh
npm run deploy
```

This type-checks everything, builds the app, applies any new D1 migrations to production, and runs `wrangler pages deploy`.

## Ideas for later

- Full-text search: D1 supports FTS5.
- A chore rotation under `/house`.
