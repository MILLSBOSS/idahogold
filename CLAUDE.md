# Idaho Gold

- Every release needs a higher `"v"` in `docs/version.js` and a short plain `"notes"` line. Phones compare it to show "Update available". The release build fails if the version already exists.
- Raise `"native"` in the same file only when the change needs a new install file: anything in `ios/`, `android/`, `capacitor.config.json`, or added/upgraded Capacitor plugins. Those phones are sent to the release page instead of updating in place.
- Keep the shape `window.APP={...};` on one line. Installed apps parse it.
- Never remove `UPD.ready()` at the end of `docs/app.js`, the `IdahoGold-web.zip` release asset, or rename either. Installed apps depend on them.
- New files in `docs/` go in the list in `docs/sw.js`.
- Never show a spot as unclaimed unless BLM's count matches the claims received (`docs/blm.js`).
