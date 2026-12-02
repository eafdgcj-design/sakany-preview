# Sakany test (off Base44)
Static Arabic RTL site (GitHub Pages) + Supabase (auth, profiles, listings with Row Level Security).

- Public sees approved listings only; owners add listings as "pending" and manage their own.
- Any visitor can open a listing details page; a logged-in student can send one interest request per listing (table `interest_requests`, status pending/accepted/declined). The provider sees requests on their own listings, admins see all of them.
- Admins (profiles.role = 'admin') see all listings and approve/reject from لوحة الإدارة.
- Owner dashboard ("أضف سكنك"): own listings with status, photos, incoming requests (beds, move-in, note), plus pause/resume and delete. Any edit or resume puts the listing back to "pending" (the `protect_listing_status` trigger blocks owners from self-approving).
- Notifications: bell in the header with an unread counter (polled every 30s), a notifications page, and "mark all read". Rows are written by DB triggers, so they work even if the browser is closed.
- Admin page: real counters (listings by status, users, requests, accepted), user list with activate/deactivate (`profiles.is_active`), and editable `platform_settings`.
- Test only: no real data. Not connected to the Base44 production app.

## Data model (phase 1)
- `profiles`: one row per user. `account_type` (student/provider), `role` (user/admin), `full_name`, `phone`, `whatsapp`, `college`, `year_level` (students), `provider_kind` (owner/broker/company).
- `listings`: `type`, `area`, `price_egp`, `details`, `residence_type` (students/females/priority), `beds_available`, `rooms`, `amenities` (jsonb key->bool), `other_amenities`, `photos` (storage paths), `admin_added`, `status` (pending/approved/rejected/paused).
- `listing_contacts`: provider contact name/phone/whatsapp per listing. Never readable by the public: only the listing owner, admins, and a student whose interest request was accepted, through the `get_listing_contact(listing_id)` function.
- `interest_requests`: `listing_id`, `student_id`, `beds_requested`, `move_in`, `note`, `status` (pending/accepted/declined). Unique per (listing, student).
- `platform_settings`: admin-editable limits (`max_listings_per_provider`, `max_interest_requests_per_student`, `default_max_price`).
- `notifications`: per-user rows with `read_at`; written by triggers (new listing, new request, request decision, listing decision). Users read only their own.

## Migrating data from Base44 (safety net)
This prototype uses plain tables (profiles, listings, interest requests). If Base44 data is needed, export each entity from the Base44 dashboard (data/entities view, CSV or JSON download, if available on the plan), then import the CSV into the matching Supabase table (Table Editor > Import CSV). Map columns by name. Users cannot be moved with passwords; they re-register. Not verified against the live Base44 app (it was not touched).


## Where things live (file and function map)
```
index.html      all page markup: <header>, nav container, one <section id="view-*"> per page
style.css       the whole design system (colors in :root, components, mobile-first media queries at 720px and 1000px)
app.js          the entry point: navigation, view switching, session bootstrap, form wiring
js/db.js        the Supabase client (createClient with the public anon key from config.js)
js/util.js      shared helpers + constants: $ , esc, fmtDate, photoUrl, normPhone, isTest, labels, RESIDENCE, MOVE_IN, PROVIDER_KIND, AMENITIES, SETTING_LABELS
js/state.js     the shared UI state (user, profile, view, listingId) + the render/refresh hooks (setHooks, rerender, refreshApp)
js/ui.js        presentational pieces: card(listing, opts) and amenityGrid(listing)
js/listings.js  public side: loadHome (filters), loadListing (details page + interest form + request limit), sendInterest, uploadPhotos
js/provider.js  provider dashboard: loadMine, ownerSetStatus (pause/resume), ownerDelete
js/notifs.js    notification bell + page: updateBell, loadNotifs, markAllRead
js/admin.js     admin page: loadAdmin, loadUsers, loadSettings, decideRequest, setStatus
js/account.js   account page: profileComplete, loadProfileForm, loadMyRequests
config.js       window.SAKANY = { SUPABASE_URL, SUPABASE_ANON_KEY, SHOW_TEST_BANNER, GOOGLE_SIGNIN_ENABLED }  (public anon key only)
logo.jpg        the Sakany logo used in the header
schema.sql      the full database schema (tables, RLS policies, triggers, functions) - run it in the Supabase SQL editor
```

Modules talk through `js/state.js`: a view module that needs to switch pages calls `rerender()` (and `refreshApp()` after a profile change), so no module imports `app.js` and there are no import cycles. The `card()` helper in `js/ui.js` is the single place a listing card is rendered; its `opts` are `clickable`, `status`, `owner` (pause/resume/delete) and `admin` (approve/reject).

## Database (Supabase project `sakany-test`)
| Table | Purpose |
| --- | --- |
| `profiles` | one row per user (auto-created on signup). `account_type` student/provider, `role` user/admin, name, phone, whatsapp, college, year_level, provider_kind, `is_active` |
| `listings` | the ads. `status` pending/approved/rejected/paused, residence_type, beds_available, rooms, `amenities` jsonb, `other_amenities`, `photos` text[] (storage paths), `admin_added` |
| `listing_contacts` | private contact data per listing (name, phone, whatsapp). Never public |
| `interest_requests` | one row per (listing, student): beds_requested, move_in, note, status pending/accepted/declined, decided_at/by |
| `platform_settings` | key/value limits: `max_listings_per_provider`, `max_interest_requests_per_student`, `default_max_price` |
| `notifications` | per-user rows (type, title, body, link_view, link_id, read_at) written by triggers |

Functions and triggers: `is_admin()`, `get_listing_contact(listing_id)` (security definer; owner, admin, or an accepted student only), `notify_admins()`, the notification triggers on listings and interest_requests, `protect_profile_fields` (nobody changes their own role/account_type), `protect_listing_status` (owners cannot self-approve; edits and resume go back to pending).
Storage: bucket `listings` - public read, authenticated upload, owner delete.

## How to change X
- **Change colors, spacing, fonts:** `style.css`, the `:root` block at the top. Every component uses those variables.
- **Add a page:** add `<section id="view-NAME" hidden>` in `index.html`, add `NAME` to the array in `render()`, add a nav button in `renderNav`, and write a `loadNAME()` called from `render()`.
- **Add a field to a listing:** add the column in Supabase, add it to `schema.sql`, add the input in the `#addForm` markup, read it in the `$("addForm").onsubmit` insert, and render it in `loadListing`.
- **Add an amenity:** append `[key, "الاسم"]` to `AMENITIES` in `app.js` (the grid, the add form, and the details page all read from that one array).
- **Change the limits:** from the admin page (إعدادات المنصة), no code needed. The per-student request limit is enforced in `loadListing` before the form is shown.
- **Change the notification text or who gets it:** the triggers in `schema.sql` (`notify_admins`, the `*_notify` trigger functions).
- **Change the contact-reveal rule:** `get_listing_contact` in `schema.sql`.
- **Deploy:** push to `main` on `eafdgcj-design/sakany-test`; GitHub Pages publishes in about a minute. Bump `?v=N` on `app.js` and `style.css` in `index.html` on every change so browsers pick it up.
- **Add a test account:** sign up on the site, then set `account_type` (and `role='admin'` for an admin) in the Supabase table editor.

## Google sign-in
The site uses Supabase Auth with the Google provider; the button (#googleBtn, "الدخول بحساب جوجل") is rendered by app.js only when GOOGLE_SIGNIN_ENABLED is true in config.js.

- Google Cloud: project sakany-516515, OAuth client "Sakany Web" (Web application), authorised redirect URI https://wdphdezkayebdmmujivb.supabase.co/auth/v1/callback. The consent screen is in Testing mode, so only the listed test users can sign in (eafdgcj@gmail.com is listed). Publishing the app or adding more testers happens in Google Auth Platform -> Audience.
- Supabase: Authentication -> Sign In / Providers -> Google is enabled and holds the client ID and secret. The secret lives only in the Supabase dashboard, never in this repo.
- Supabase: Authentication -> URL Configuration has Site URL https://eafdgcj-design.github.io/sakany-test/ and the redirect allow list entry https://eafdgcj-design.github.io/sakany-test/** .
- The client calls db.auth.signInWithOAuth with redirectTo = the current page, so the session comes back to the same view.
- Rotating the secret: Google Cloud -> Clients -> Sakany Web, then paste the new secret in Supabase and save.

## Status
Test data removed on 2026-12-02 (banner + all test listings). The old rows are kept as JSON in the table `public._backup_20261202` (RLS on, no policies) if anything needs restoring. SHOW_TEST_BANNER in config.js controls the test banner.
Done: details page, interest requests, admin review, provider dashboard (add/list/pause/resume/delete/incoming requests), notifications with triggers, profile page + my requests, admin users/settings/counters, admin-added listing on behalf of an owner, the "كيف تعمل سكني" page, design system (mobile-first, navy/cyan), modular js/ split, and Google sign-in (Supabase provider + test user + button).
Next: none scheduled - the site is ready for a real listing, or for publishing the Google consent screen out of Testing mode when real users arrive.


## Texts, font and look (added Dec 2)
- **All visible wording lives in `js/texts.js`.** Object `T` with nested keys. HTML elements use `data-t="home.heroTitle"` (also `data-t-placeholder`, `data-t-title`, `data-t-alt`); `applyTexts()` fills them. JS modules import `T` and read `T.js.<file>_NN` or `T.nav.*`.
- **How to change a wording:** edit the string in `js/texts.js`. Then bump `texts.js?v=N` in every import (app.js and js/*.js) and `app.js?v=N` in index.html, otherwise the browser serves the cached old text.
- **Font:** IBM Plex Sans Arabic (Google Fonts link in index.html). Set only by `--font` in the `:root` block of style.css.
- **Hero visuals:** `.hero-float` block in index.html (inline SVG icons and chips, no images); styles in the "hero visuals" section at the end of style.css. Chip wording is `home.float*` in texts.js.
- **Contact button:** `a.support` in index.html, styled at the end of style.css (navy/teal, circle on mobile). Label is `support.label`.
- Bump `style.css?v=N` in index.html after CSS edits.
