# Expences Management on a phone

Two ways to get it as an app. Both need the website to be served over **HTTPS** (see `deploy/`).

## 1. Install from the browser (no store, works today)
- **Android (Chrome):** open the site, log in, open the profile (top right) and tap **Install**, or Chrome menu `⋮` > **Install app**.
- **iPhone (Safari):** tap **Share** > **Add to Home Screen** > **Add**.

It opens full screen from the home screen with the Expences logo, and keeps working offline (changes upload when the internet is back).
Open it once while online first, so the app files are saved on the phone.

## 2. A real Android app file (APK)
The project is already wrapped with Capacitor (`android/` folder, app id `com.expences.management`).
It opens your live HTTPS site inside a native app, so login, the API and offline sync behave exactly as in the browser.

Needed once on your computer: **Node 18+**, **JDK 17** and **Android Studio** (or just the Android command-line SDK).

```bash
npm install
MOBILE_URL=https://your-domain.com npm run mobile:apk
```

The file is created here:

    android/app/build/outputs/apk/debug/app-debug.apk

Put it on the phone (USB, WhatsApp, Drive, `adb install app-debug.apk`), open it and allow **install from this source**.
To change the app in Android Studio: `npm run mobile:open`.

### For the Play Store
`MOBILE_URL=https://your-domain.com npm run mobile:release` makes an app bundle (`.aab`). Sign it with your own key
(Android Studio > Build > Generate Signed Bundle) and upload it in the Play Console.

### iPhone app
Needs a Mac with Xcode: `npm i -D @capacitor/ios && npx cap add ios && npx cap sync ios && npx cap open ios`.

## Notes
- The API cookie is `SameSite=Strict`, which is why the app loads your site (same address as the API) instead of its own files.
- Change the icon: replace `public/favicon.svg`, then regenerate the PNGs (`public/icon-*.png`, `android/app/src/main/res/mipmap-*`).
