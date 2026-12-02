# Sakany test (off Base44)
Static Arabic RTL site (GitHub Pages) + Supabase (auth, profiles, listings with Row Level Security).

- Public sees approved listings only; owners add listings as "pending" and manage their own.
- Admins (profiles.role = 'admin') see all listings and approve/reject from لوحة الإدارة.
- Test only: no real data. Not connected to the Base44 production app.

## Migrating data from Base44 (safety net)
This prototype uses plain tables (profiles, listings, interest requests). If Base44 data is needed, export each entity from the Base44 dashboard (data/entities view, CSV or JSON download, if available on the plan), then import the CSV into the matching Supabase table (Table Editor > Import CSV). Map columns by name. Users cannot be moved with passwords; they re-register. Not verified against the live Base44 app (it was not touched).
