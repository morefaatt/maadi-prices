# أسعار البقالة في القاهرة

Price comparison for groceries in Cairo. Five stores are read from their own public
catalogue feeds: Spinneys, Seoudi, HyperOne, Gourmet Egypt and Metro. Nothing is read
from flyers or scraped from a shop's website pages.

- `data/data.json` — the public dataset the app fetches. Anyone with the URL can read it;
  it holds store prices and public item names only.
- `app/` — the Android app (Java, single WebView, Arabic RTL).
- `scripts/build-apk.sh` — builds a signed debug APK with the Android SDK tools, no Gradle.
- `.github/workflows/build.yml` — builds the APK on push and attaches it to a release.

The page version of the same data lives at https://files.instinct.com/g4k8v7s31z5a-maadi-grocery-prices
(private to the owner's account).
