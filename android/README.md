# MD|442 for Android

A small wrapper: one activity with a full-screen WebView that carries an offline copy of the phone app
(the `md442/` folder of the [`site`](https://github.com/mathewdunn89-ggw/MD-MODULE/tree/site) branch, packed as the
APK's `assets/`).

- `src/space/nestgroup/md442/MainActivity.java`: the activity.
- `AndroidManifest.xml`, `res/`: manifest, name and launcher icons.

Min SDK 24, target SDK 34. Sign your build with your own key. The release signing key is not in this repository.

Ready-made app: [md442.apk](https://music.nestgroup.space/api/md442.apk).

## Updates
The machine itself (md442.js, the css, the sample banks) loads from the site every time, so changes on the site need no
new APK; offline the app uses the copy built in. From 2.4 the app also reads `md442/android/version.json` on the site
(`{"versionCode": 15, "versionName": "2.4", "url": "https://music.nestgroup.space/api/md442.apk"}`). When its
versionCode is higher than the installed one, the app offers to download the new APK (Download, Later, Skip this
version). Publish a new APK and its version.json together, the APK first.
