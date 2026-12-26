# Browser room service

The game uses this service for discovery and connection setup. Hosts and guests still exchange inputs and snapshots directly. A static site without a configured service keeps the manual invite and reply flow. The LAN helper runs the same directory in memory.

## Publish for GitHub Pages

Use a Cloudflare account with a Workers subdomain. Check the account and usage limits before deploying. The Worker uses one SQLite-backed Durable Object. Its allowed browser origin is set in `wrangler.jsonc`.

```sh
npx --yes wrangler@4.177.0 login --use-keyring --scopes account:read user:read workers_scripts:write
npm run deploy:rooms
```

The deploy command checks the published endpoint, then writes its public URL to `tools/multiplayer/rooms/origin.json`. Include that file in the next Pages release. A new build stamps the endpoint into both game entry pages. No Cloudflare credentials belong in the repository. To disable discovery on Pages, set the origin back to an empty string and republish the game.

New workers.dev addresses can take a few minutes to accept HTTPS connections. If the upload succeeded but verification timed out, run `npm run deploy:rooms -- --verify https://wild-wild-space-rooms.mhoeppner89.workers.dev` to check the existing deployment and save its URL.

## Privacy and lifetime

- Opening Multiplayer lists visible rooms. Hosts can opt out of listing before creating a room. The directory returns only the room ID, pilot name and open seat count. It groups visitors by a salted digest of their public IPv4 address or IPv6 /64. A match is a hint. People can share an address, and devices on one Wi-Fi can use different addresses.
- A four-digit code is a way to find the room from another network. Join attempts are limited to 20 per network per minute. Host approval precedes the exchange of WebRTC descriptions. Returning players use a separate reconnect ticket. The actual seat credential travels directly between peers.
- Listings disappear when full, when a round starts, on close or after 20 seconds without a heartbeat. The service expires waiting requests at 60 seconds and rooms after 90 seconds of inactivity. It clears finished descriptions on guest acknowledgement and sweeps expired records once a minute while active.
- Room service requests omit cookies and reject redirects. Browser access is limited to the configured origin. No connection endpoint comes from a link or QR code.

## Check locally

After `npm run build`, run `node tests/browser/multiplayer-nearby.mjs` to exercise the local helper. For the split-origin Pages flow, start `npm run serve 4276` and the local Worker in separate terminals.

```sh
npx --yes wrangler@4.177.0 dev --local -c tools/multiplayer/rooms/wrangler.jsonc --port 8793 --var GAME_ORIGIN:http://127.0.0.1:4276 --persist-to output/rooms/workerd
```

```sh
VR_BASE_URL=http://127.0.0.1:4276/ VR_ROOMS_ORIGIN=http://127.0.0.1:8793 node tests/browser/multiplayer-nearby.mjs
```

The test supplies the endpoint as page metadata and uses real WebRTC channels. It verifies the configured STUN address while keeping the traffic local.

To check a packaged build against the **live** room service before releasing it, run `VR_TEST_PUBLISHED_ROOMS=1 node tests/browser/multiplayer-nearby.mjs` after building. The test serves the local files under the Pages URL in isolated browser contexts. It creates a real, briefly visible room on the current network and closes it at the end.
