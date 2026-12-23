# Challenge Engineer

| Page | What it is for |
|---|---|
| `/` | Public site: rules, challenges, score, sign-up |
| `/match` | Match clock, judge screen and winner reveal. Works on a phone or laptop. |
| `/admin` | Your page: challengers and results. Needs the admin key. |

Run it with `node server.js` (Node 20 or newer, nothing to install). Run the checks with `npm test`.

Challenges and forfeits are in `public/problems.js`. Filming advice is in `PLAYBOOK.md` and `LAUNCH.md`.

## Putting it online

It needs a host that runs Node or Docker **and keeps files on a permanent disk**. A static host such as GitHub Pages cannot save sign-ups, and a host without a permanent disk will delete them on every restart. Run only one copy of the server.

Set these on the host:

| Setting | Value |
|---|---|
| `ADMIN_KEY` | A long random password, 16 characters or more. Never share it. |
| `DATA_DIR` | The folder of the permanent disk, for example `/data`. The app must be allowed to write there. |
| `SITE_URL` | The full address, for example `https://example.com`. Makes link previews work. |
| `TRUST_PROXY` | `1` if the host puts a proxy in front, as most do. Leave it out if visitors connect directly, or limits can be dodged. |

`PORT` is normally set by the host. The health check address is `/api/health`.

After it is online: open `/admin` with your key, send one test challenge, restart the app, and check the challenge is still there. Then delete it.

## Backups and privacy

Everything is in `DATA_DIR`: `challengers.json` and `results.json`. Copy them somewhere safe every week. They contain people's contact details, so never put them on GitHub (`.gitignore` already blocks `data/`). If someone asks to be removed, use Delete on the admin page.
