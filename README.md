# SOAKED

Water tag for your grade. Secret targets, proof clips, purges and bounties.

- **Play the demo:** `/demo` runs a full 12-player game in your browser (bots, no sign-in).
- **Real games:** magic-link sign-in, create a game, share the code.

## How it stays fair

- Everyone hunts one team in a hidden loop. The loop lives only in Postgres and players can never read it (row-level security, tested).
- Every game move is a server function that checks the rules: target, safe hours, purges, bounties, disputes.
- Proof clips sit in a private bucket. Only the two players, mods, and (once approved) the game can see them.
- Radar is opt-in and blurred to a ~450 m grid by default.

## Stack

Next.js 16, React 19, Tailwind 4, Supabase (Postgres, RLS, Realtime, Storage), Leaflet + OpenStreetMap.

## Run it

```bash
npm install
cp .env.example .env.local   # add your Supabase URL + publishable key
npm run dev
```

Database: apply `supabase/migrations/*.sql` in order, then expose the `soaked` schema in Supabase (Settings → Data API).

Tests: `npx vitest run` (ring engine, demo store, and the real SQL in an in-memory Postgres).
