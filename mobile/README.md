# Qumrh for phones

Android and iPhone, one Flutter project. It uses the same account and server as the PC app.

- `lib/core` – the server, the account, the video work (`edit.dart`), notices while closed (`background.dart`)
- `lib/ui` – colours, buttons, the player
- `lib/screens` – the pages
- `tool/lab.dart` – opens one page in a browser against a local server (only for looking)

Builds run on GitHub (`.github/workflows/mobile.yml`) when a commit message has `[apk]`, `[ipa]` or `[try]`; the files are in the release
`phone-1.0.0`. The trial APK is signed with `android/app/trial.jks`, which is only for testing. For Google Play set `QUMRH_KEYSTORE`,
`QUMRH_KEY_PASS` and `QUMRH_KEY_ALIAS`. The IPA is not signed: Sideloadly or AltStore signs it.
