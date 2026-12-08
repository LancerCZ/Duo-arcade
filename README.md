# Duo Arcade 2

A portrait-first arcade for two browsers. The supplied `index.html` was a Vite starter shell without game logic, so the five returning games were recreated along with six new games.

## Deploy to GitHub Pages

1. Unzip `duo-arcade-2.zip`, or use the contents of `public/arcade/` directly. Keep `index.html`, `.nojekyll`, and the folders in the same relative layout.
2. Put those files at the publishing root of your repository, or in `docs/`. In **Settings > Pages**, select **Deploy from a branch** and select that folder.
3. On the published HTTPS URL, create a room on one phone. Open the QR invite or share link on the second phone, or enter the six-character code. No build, accounts, environment variables, or server of your own are needed.

Use HTTP(S), not `file://`, to load the ES modules. For local preview, run `npm install` and `npm run dev`. The optional `npm run build` produces another static distribution in `dist/`.

## How it works

- One player suggests a game and the other accepts. Both can edit their nickname, avatar, and color. The scoreboard, achievements, and up to 80 recent matches are stored on this device only.
- PeerJS Cloud brokers the WebRTC connection. The host tab validates moves and keeps the authoritative state. The site watches the connection and tab visibility, pauses play when appropriate, redials after a drop, and replays the current board from the host. Timed games resume with a countdown. Quick Tap compares reaction times rather than packet order.
- Text, reactions, and photos travel in the encrypted WebRTC channel. PeerJS may route encrypted traffic through a relay when necessary; the site has no chat or image storage service. Photos are previewed locally and re-encoded to JPEG before sending, at most 960 pixels on a side and 170 KiB. Chat lasts only for the current page session; viewers can explicitly download photos.
- Keep both tabs available. A phone OS can suspend or discard a browser while it is locked. Recovery happens when the page returns; closing the host tab permanently, clearing site data, or a network that blocks WebRTC can end a session. This is a friendly arcade, not a tamper-proof competitive service.

## Game modules

The catalog is in `public/arcade/catalog.js`. Put a new game's rules and board in its own `public/arcade/games/<id>.js` and add the matching catalog entry. Export `create`, `act`, and `mount` on the default object; add `step` for state that changes over time, `view` to omit information from a particular player, and `resetControls` for controls that must clear when paused. `matches.js` handles suggestion, sync, the pause clock, results, and rematches centrally. `games/common.js` contains shared canvas, touch, and board helpers.

## Verification

| Stage | Covered in two Chromium clients |
| --- | --- |
| Lobby and chat | Nicknames, avatars and colors, QR decoding, share-link and manual-code entry, typing, unread count, escaped text, reactions, photo preview and download, reload and offline recovery |
| Returning games | All five games; board restore, turn control, rematch, scores, history, achievements, and in-game chat. Visibility pause in Pong and false starts in Quick Tap |
| New courts and fleets | Air Hockey touch controls, Tank Duel movement and shots, Battleship fleet placement, private boards, hits, and victory |
| New tabletop and drawing | Completed games of Dots and Boxes, Memory Pairs, and Draw and Guess; private reveals and real-time drawing updates |
| Reliability | Full-room rejection and replacement, plus pause and resume under simulated high latency |

The 16 browser tests use separate mobile-sized Chromium contexts and real WebRTC; the test-only local PeerServer is not part of the upload. Four rule tests cover end conditions, reaction timing, and hidden state. The extracted upload was also served under a project subpath for a successful public PeerJS Cloud pairing and synchronized move. Physical phone lock/app switching, native camera capture, audio/haptics, iOS Safari, and play across separate carriers or restrictive NATs were not tested.

```sh
npx playwright install chromium
npx playwright test
node --test tests/rules.test.mjs
npm run build
node tests/pages-smoke.mjs
```