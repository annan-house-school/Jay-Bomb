# Jay-Bomb — Army Builders

A 3D army game by **JOSIAH ANNAN**. Five starter troops, solo matches, a cup, building, 15 guns, 15 armor tiers, 15 army levels, and five-player friend rooms.

[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/annan-house-school/Jay-Bomb)

## Play from GitHub

1. Tap **Open in GitHub Codespaces** above.
2. Tap **Create codespace**. GitHub may ask you to sign in.
3. Wait for setup. Open **Ports**, then open port **5173** in your browser.

The game starts on its own. The Codespace keeps coins and gear in its own local database. For friends, share the forwarded port with GitHub's port sharing controls, then share the game room code. When the Codespace stops, the game server stops. GitHub may apply Codespaces usage limits.

## Run on your own computer

Requires Node.js 24 and npm. No ChatGPT account, Sites tools, Cloudflare account, secrets or hosted database is needed for local play.

```sh
npm ci
npm run dev
```

Open http://localhost:5173. The database is created and updated automatically. Local saves live in `.wrangler/state`; keep that folder to keep your progress. Each browser has its own player ID. Do not share or commit local database files.

## Build and prove it runs

```sh
npm test
npm run check
npm run build
node scripts/smoke-test.mjs
```

The smoke test starts the built game, checks the home page and API, earns a match reward, buys a gun, joins a friend room, restarts the server and checks the saved gear. It uses fresh test player IDs in the local database. It does not test a real microphone connection or visual WebGL rendering.

To play the built version:

```sh
npm start
```

## Hosting

This is a full game with a server, not a static GitHub Pages site. GitHub Pages cannot run its save store, rooms or voice signaling. Codespaces runs all of those for development and play tests. For an always-on public version, use a Cloudflare Worker with a real D1 database: replace the placeholder database ID in `wrangler.jsonc`, apply the migrations remotely, build, and deploy `dist/server/wrangler.json`. Never use the placeholder ID for remote deployment. HTTPS is needed for microphones and installing the app outside localhost. Voice across different networks may need a TURN relay, supplied through the server's `VOICE_ICE_SERVERS` setting; no relay credentials are included.

The separate `vite.standalone.config.ts`, `worker/standalone.ts` and `wrangler.jsonc` run without Sites plugins. The original Sites files are kept for reference; the normal npm commands use the independent setup. GitHub Actions runs the checks, build and real-server smoke test on pushes and pull requests.
