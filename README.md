# AYUB MULTI DOWNLOADER API

**Developed by Ayub Khan — AYUB TECH**

TikTok, Instagram, Facebook, Twitter/X, Pinterest aur SoundCloud ki
video ka download link dene wali API hai. Sirf API hai, website/index
page nahi hai — kisi bhi bot, website ya app se istemal kar sakte ho.
CORS open hai (`Access-Control-Allow-Origin: *`) aur OPTIONS preflight
bhi handle hota hai, to browser se call karne par CORS ka masla nahi hoga.

## Files

- `api/download.js` — Vercel serverless API (asal code, koi library nahi chahiye)
- `package.json`, `vercel.json` — Vercel settings

Har response mein ye lazmi aata hai:

- `developer: "Developed by Ayub Khan"`
- `join_link: "https://t.me/ayubkhan798999"` (AYUB TECH Telegram channel)

Chaho to Vercel par env vars set karke dono badal sakte ho, code
chhune ki zaroorat nahi: `DEVELOPER_NAME` aur `JOIN_LINK`.

## Deploy — GitHub + Vercel

1. GitHub par naya repository banao aur is zip ki saari files upload
   karo (`api` folder ke andar `download.js` hona chahiye, structure
   na badlo).
2. vercel.com → **Add New → Project** → apna repository **Import** →
   **Deploy**.
3. Koi setting badalne ki zaroorat nahi. Deploy ke baad Vercel link
   dega, masalan `https://ayub-multi-downloader.vercel.app`

## API istemal

```
https://aapki-site.vercel.app/api/download?url=VIDEO_LINK
```

Masalan:

```
https://aapki-site.vercel.app/api/download?url=https://www.tiktok.com/@tiktok/video/7106594312292453675
```

Response mein `status`, `platform`, `title`, `thumbnail`, `author`,
`video` (sab se best download link) aur `formats` (quality wise saaray
links) aate hain, saath mein `developer` aur `join_link` bhi.

Ghalat ya unsupported link par API saaf JSON error deti hai aur
supported platforms ki list bhi bata deti hai.

## Sachai wali baat

- Ye API free third-party services (tikwm, savemedia) se link laati
  hai. Ye services kabhi slow ho sakti hain ya band bhi — us surat
  mein API hang nahi hogi, saaf JSON error de degi.
- Private video ka link nahi milega, sirf public videos chalte hain.
- Supported platforms sirf upar walay 6 hain. YouTube, Vimeo,
  Dailymotion, Reddit, Snapchat waghera supported nahi — un par API
  saaf error degi.
