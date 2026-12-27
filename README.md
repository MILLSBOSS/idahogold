# Idaho Gold Finder

A free app for iPhone, iPad and Android that shows where gold has been found in Idaho and checks every spot against live BLM mining claims.

- **Best Spots:** 21 historic placer gold areas, with claimed and unclaimed counts
- **Unclaimed:** gold spots on BLM and National Forest land with no claim on file
- **Map:** claims, gold spots, land ownership and an "Am I on a claim?" button
- **Saved:** spots kept with their maps for use without signal
- **Rules:** Idaho panning basics and who to call

---

## 📦 Everything in one download

**[IdahoGold-All-In-One.zip](../../releases/latest/download/IdahoGold-All-In-One.zip)** contains the iPhone and Android app files, the source code, and a "START HERE" guide.

## 📱 Use it on iPhone (free, no App Store)

1. Open **https://millsboss.github.io/idahogold/** in **Safari**.
2. Tap the **Share** button (square with an arrow).
3. Tap **Add to Home Screen**, then **Add**.

"Idaho Gold" gets its own icon and opens full screen. Save spots before a trip to use them without signal.

*First time only, for the repo owner:* turn the website on in **Settings → Pages**. Under **Branch**, pick `main` and `/docs`, then **Save**.

## 📱 Use it on Android (free, nothing to download)

1. Open **https://millsboss.github.io/idahogold/** in **Chrome**.
2. Tap **Install app** at the top of the app, or tap **⋮** (top right) → **Add to Home screen** / **Install app**.

**Using Firefox?** Open the same link, tap **⋮** → **Install**.

## ⬇️ App files: iPhone (.ipa) and Android (.apk)

Every change to the app automatically builds both files and posts them on the **[Releases](../../releases/latest)** page:

- **iPhone and iPad:** [IdahoGold.ipa](../../releases/latest/download/IdahoGold.ipa)
- **Android:** [IdahoGold.apk](../../releases/latest/download/IdahoGold.apk)

### Install the .ipa on iPhone (free)

Apple only runs apps signed with an Apple ID. **Sideloadly** (sideloadly.io, for Windows or Mac) signs the app with your own free Apple ID and installs it:

1. Install **Sideloadly** and **iTunes** (Windows: the version from apple.com, not the Microsoft Store one).
2. Plug your iPhone into the computer with a cable and tap **Trust** on the phone.
3. Drag `IdahoGold.ipa` into Sideloadly, enter your Apple ID, and click **Start**.
4. On the iPhone, go to **Settings → General → VPN & Device Management**, tap your Apple ID, and tap **Trust**.
5. On iOS 16 or newer, also turn on **Settings → Privacy & Security → Developer Mode** and restart when asked.

With a free Apple ID, the app has to be re-signed every **7 days**. Run Sideloadly again (it can do this automatically over Wi-Fi). **AltStore** (altstore.io) works the same way.
With a paid developer account ($99/year), use the TestFlight route below instead, which has no 7-day limit.

### Install the .apk on Android

Download it on the phone, tap it, allow "install unknown apps" if asked, then tap **Install**.
If a newer .apk won't install over the old one, remove the old app first. That also clears its saved spots.

## 🍎 App Store / TestFlight version (no Mac needed)

The workflow **iPhone app to TestFlight** builds the iPhone app on GitHub's Macs and uploads it with Apple's App Store Connect API.

One-time setup:

1. Join the **Apple Developer Program** ($99/year) at developer.apple.com.
2. In **App Store Connect → Apps → +**, create a new app with Bundle ID **com.millsboss.idahogold**.
   Register the ID under Certificates, IDs & Profiles → Identifiers if it isn't offered.
3. In **App Store Connect → Users and Access → Integrations → App Store Connect API**, create a key with **Admin** access.
   Note the **Key ID** and **Issuer ID**, and download the `.p8` file. You can download it only once.
4. Find your **Team ID** at developer.apple.com → Account → Membership.
5. In this repo, go to **Settings → Secrets and variables → Actions → New repository secret** and add:
   - `APPLE_TEAM_ID`: your Team ID
   - `ASC_KEY_ID`: the Key ID
   - `ASC_ISSUER_ID`: the Issuer ID
   - `ASC_KEY_P8`: open the `.p8` file in a text editor and paste all of it
6. Go to **Actions → iPhone app to TestFlight → Run workflow**.

After about 15–30 minutes the build appears in **TestFlight** in App Store Connect.
Install Apple's **TestFlight** app on your iPhone to use it, or submit it for App Store review from App Store Connect.

## 🔄 Updates

When a new version comes out, the app shows an **Update available** bar the next time it's opened. Tap **Update** and it downloads, checks and switches to the new version. Saved spots stay. **Rules → Check for updates** looks right away. If a new version fails to start, the app goes back to the one before it.

A few changes, like adding a new phone permission, need a new `.ipa` or `.apk`. The app says so and links to it. Versions before 1.2.0 can't update themselves.

**To release an update:** raise `"v"` in `docs/version.js`, change `"notes"` to say what's new, and push to `main`. If the change touches `ios/`, `android/`, Capacitor or its plugins, raise `"native"` too.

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

## Project layout

| Folder | What it is |
|---|---|
| `docs/` | The app itself (also the website served by GitHub Pages) |
| `ios/`, `android/` | Native app projects (Capacitor) |
| `assets/` | Icon and splash screen artwork |
| `bundle/` | The guide that goes in the all-in-one zip |

To change the app, edit the files in `docs/`, then commit.
To build locally, run `npm install && npx cap sync`, then `npx cap open ios` or `npx cap open android`.
