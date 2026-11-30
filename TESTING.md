# Run check — 30 November 2026

Independent setup, Node.js 24.22.3, Linux. No Sites credentials or ChatGPT login used.

- Dependencies installed from the lockfile.
- `npm test`: passed all game test files.
- `npm run check`: passed TypeScript checks.
- `npm run build`: passed using the independent Vite/Cloudflare config.
- `npm run dev`: started at port 5173 and applied local database migrations.
- `node scripts/smoke-test.mjs`: passed against the built game over HTTP.

Actual smoke-test output:

```text
PASS: built home page, 5 starter troops, match, 5,000 coin win, gun purchase, friend room, and save after server restart.
```

The run environment blocks network-interface enumeration. For the local server test only, a temporary external Node preload supplied the loopback interface when that OS call failed. It was not needed for the build or game checks and is not shipped with the game. GitHub Actions repeats the normal commands on a standard Ubuntu runner without that preload.

This proves server startup, HTTP responses, rewards, purchases, rooms and durable local saves. It does not prove visual GPU rendering, a real microphone call, or a live Codespaces session. Codespaces and Actions configuration are supplied; no Codespace was created here.
