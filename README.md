# Idaho Gold Finder

An iPhone app that shows where gold has been found in Idaho and checks every spot against live BLM mining claims.

- **Best Spots:** 21 historic placer gold areas, with claimed and unclaimed counts
- **Unclaimed:** gold spots on BLM and National Forest land with no claim on file
- **Map:** claims, gold spots, land ownership and an "Am I on a claim?" button
- **Saved:** spots kept with their maps for use without signal
- **Rules:** Idaho panning basics and who to call

## Put it on your iPhone

### Home Screen version (free, never expires)

1. In this repository, open **Settings > Pages**. Under **Branch**, pick `main` and `/docs`, then **Save**.
2. After a minute or two, open the address shown there in **Safari**.
3. Tap **Share**, then **Add to Home Screen**.

### Install file (.ipa)

1. Download `IdahoGold.ipa` from **Releases**.
2. Install it with **Sideloadly** on a computer, using your own Apple ID.
3. On the iPhone, trust your Apple ID in **Settings > General > VPN & Device Management**.

With a free Apple ID the app has to be signed again every 7 days.

## How it stays current

The app holds the historical gold locations. Claims are never built in. It asks BLM's Mineral and Land Records System for current claims when it opens (saved answers are reused for 12 hours), when you tap **Refresh**, and when you open a spot.

BLM's own count is compared with what arrived. If they don't match, the spot is not shown as unclaimed.

| Data | Source |
|---|---|
| Mining claims | BLM MLRS, Mining Claims (Not Closed) |
| Land ownership | BLM Idaho Surface Management Agency |
| Wilderness, withdrawals, recreation areas | U.S. Forest Service and BLM Idaho |
| Gold locations | USGS Mineral Resources Data System |
| Stream seasons | Idaho Department of Water Resources |
| Streams and topo maps | USGS |

## Limits

- BLM usually maps a claim to the quarter section, not its exact stakes. Some claims can't be mapped, and new ones can take up to 90 days to appear.
- USGS locations are historical and approximate.
- Posted stakes and notices on the ground win over the map.

Not made or endorsed by any government agency. Map code: [Leaflet](https://leafletjs.com) (BSD-2-Clause).
