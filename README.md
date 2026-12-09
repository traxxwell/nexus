# NEXUS — Personal Command Center

A dark neon productivity dashboard starter. The first implemented module is the Time Bank.

## Time Bank rules
- Earn exactly 30 minutes on Wednesdays.
- One earning per calendar Wednesday, enforced by the database.
- Withdraw exactly 30 minutes on any day.
- Withdrawals are rejected if the balance is below 30 minutes.
- The database calculates the balance from an append-only transaction history.
- Actions are atomic database RPCs to prevent duplicate Wednesday credits and concurrent overspending.

## Stack
- Static frontend (HTML, CSS, JavaScript)
- Supabase PostgreSQL + RPC functions for cross-device sync
- No user account / no traditional login
- `noindex, nofollow` metadata and `robots.txt`

## Setup
1. Create a Supabase project.
2. Open Supabase SQL Editor and run `supabase/timebank.sql`.
3. Copy the Project URL and anon/public key from Supabase API settings.
4. Open NEXUS, click the gear, and enter:
   - Supabase Project URL
   - Supabase anon/public key
   - A long random workspace key (at least 24 characters). Use the same key on every device.
5. Deploy the files to a static host such as GitHub Pages or Vercel.

## Important privacy note
The workspace key is a bearer secret, not account authentication. Anyone who obtains it can view or change the associated time bank. The database table itself is not directly accessible through the anon API; only the narrow RPC functions are exposed. Do not store sensitive information in this no-login setup.

## Deploy
This starter is static and can be deployed from the repository root. For GitHub Pages, enable Pages from the `main` branch / root. For Vercel, import the repository and use the root directory with no build command.

## Current scope
The Time Bank and a locally stored daily focus note are implemented. Planner, Tasks, Projects, and Notes are placeholders for later iterations.