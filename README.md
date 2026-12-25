# Santa's Vault

A responsive Naija Christmas vault with Supabase authentication, shared wallets and gifts, and realtime player presence.

## Connect a Supabase project

1. Open the existing project's SQL Editor and run the complete [`supabase/schema.sql`](supabase/schema.sql). Re-run the complete file after updates. It creates the tables, row-level security policies, signup trigger, and server-side functions for gifts, mystery boxes, auctions, community activities, chat, and daily challenges.
2. The project URL and **publishable** key supplied for this app are configured in [`supabase-config.js`](supabase-config.js). Replace them there if you use a different project.
3. In Supabase **Authentication → Providers → Email**, enable email/password sign-in and turn **Confirm email** off. Supabase Auth requires an email identifier internally, so new username accounts use a non-deliverable `username@wishes.invalid` alias. No email is sent or verified, and password recovery is unavailable. Existing accounts created with real emails can still sign in using their email.
4. Serve the repository root locally:

   ```bash
   python3 -m http.server 4173
   ```

   Open `http://localhost:4173` and sign up with a username and password. Usernames are case-insensitive for sign-in and must be 3–20 letters, numbers, or underscores.

Deploy the static files to any HTTPS static host (for example, Netlify or Vercel). The Supabase URL and publishable key are browser-visible; **never use a secret key in this app**. The SQL migration enables row-level security and does not allow clients to update wallet balances or insert gifts directly.

Wallet changes are committed by authenticated database functions; clients cannot write balances or create gifts directly. Sending cash or a shop gift debits the sender immediately; the recipient claims cash or adds the item to their collection by opening it. Mystery-box contents are selected server-side and revealed only once. Unopened transfers remain pending in the recipient's inbox. The pinned Supabase JS client is loaded from `esm.sh` at runtime, so the page needs internet access. Existing browser-local demo data is not imported into the shared database. Currency is demo currency, not real money. Username-only accounts have no email verification or password recovery; users must keep their password safe. Public deployment requires your own Supabase and hosting projects; this repository does not contain secret API keys.
