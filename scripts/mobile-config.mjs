// Points the Android app at your live website, then it is ready for `cap sync`.
//   node scripts/mobile-config.mjs https://app.example.com
//   (or set MOBILE_URL=https://app.example.com)
// The app inside the phone loads your site (HTTPS), so login cookies, the API and offline sync all work exactly as in the
// browser. Without a URL it packages the built files only (good for the offline screens, not for logging in).
import { readFileSync, writeFileSync } from 'node:fs';

const url = process.argv[2] || process.env.MOBILE_URL;
const file = new URL('../capacitor.config.json', import.meta.url);
const config = JSON.parse(readFileSync(file, 'utf8'));

if (url) {
  if (!/^https:\/\//.test(url)) { console.error('The site address must start with https://'); process.exit(1); }
  config.server = { ...config.server, url: url.replace(/\/+$/, ''), cleartext: false };
  console.log(`Android app will open ${config.server.url}`);
} else {
  delete config.server.url;
  console.log('No site address given: the app will use the files packaged inside it.');
}
writeFileSync(file, JSON.stringify(config, null, 2) + '\n');
