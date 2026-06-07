# Guardian Field Ledger

A Cloudflare Worker-compatible Sites app for viewing read-only Destiny 2 character stats through the Bungie API.

## Local setup

1. Register an app at Bungie and get an API key.
2. Copy `.env.example` to `.env`.
3. Set `BUNGIE_API_KEY`.
4. Run:

```sh
npm run dev
```

The API key is only read by the Worker/server route. The browser talks to same-origin `/api/*` endpoints and never receives the key.

## Deployment setup

Set these runtime environment variables in Sites before deploying a live API-connected version:

```txt
BUNGIE_API_KEY
BUNGIE_MANIFEST_LOCALE
```

