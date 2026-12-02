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
