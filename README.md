# WA Polisi (Android)

Aplikasi simulasi **WhatsApp Polisi Indonesia** berbasis AI untuk membantu orang tua menasihati dan mendisiplinkan anak secara bijak, tegas, dan humanis.

## Fitur Utama
- **UI Familiar seperti WhatsApp Indonesia:** Tab Chat, Pembaruan (Status & Saluran), Komunitas, Panggilan, Keypad `110`, dan Popup Foto Profil realistis.
- **Telepon Suara AI Dua Arah:** Ayah/Ibu menelepon lewat speakerphone dan melaporkan apa saja secara bebas — AI Polisi menanggapi spontan dan otomatis mengingat nama anak dari obrolan.
- **Multi-Provider AI Gratis:** Auto Gratis tanpa API key, Google Gemini, Groq Cloud, OpenRouter (`:free`), dengan auto-failover anti-token habis & cadangan offline.
- **Jadwal Panggilan Masuk Palsu:** Atur telepon suara/video masuk dari Polisi (langsung atau tunda 5 / 15 / 30 detik) di menu `⋮ → Setelan`.
- **Production Release:** Signed APK v2 (RSA 2048-bit) dengan R8 minification & resource shrinking (4,25 MB).

## Build Lokal
```bash
npm install
npm run build
npx cap sync android
cd android && ./gradlew assembleRelease
```
