// ============================================================
//  AYUB MULTI DOWNLOADER API
//  TikTok · Instagram · Facebook · Twitter/X · Pinterest · SoundCloud
//  Developed by Ayub Khan — AYUB TECH
//
//  Ek hi endpoint:  GET /api/download?url=<video link>
//  Jawab hamesha saaf JSON mein aata hai, CORS open hai taake
//  koi bhi bot / website / app isay seedha istemal kar sake.
// ============================================================

// Branding — Vercel par env vars set karke badal sakte ho,
// code chhune ki zaroorat nahi.
const BRAND = {
  developer: process.env.DEVELOPER_NAME || "Developed by Ayub Khan",
  join_link: process.env.JOIN_LINK || "https://t.me/ayubkhan798999",
};

const SUPPORTED = ["TikTok", "Instagram", "Facebook", "Twitter/X", "Pinterest", "SoundCloud"];

// Hostname se platform pehchano. Sirf asal domain match hota hai,
// is liye "tiktok.com.evil-site.com" jaisi nakli link pass nahi hogi.
const PLATFORM_HOSTS = [
  ["tiktok", ["tiktok.com"]],
  ["instagram", ["instagram.com"]],
  ["facebook", ["facebook.com", "fb.watch", "fb.com"]],
  ["twitter", ["twitter.com", "x.com"]],
  ["pinterest", ["pinterest.com", "pin.it"]],
  ["soundcloud", ["soundcloud.com"]],
];

function platformOf(hostname) {
  const host = hostname.toLowerCase().replace(/^www\.|^m\.|^vm\.|^vt\./, "");
  for (const [platform, domains] of PLATFORM_HOSTS) {
    if (domains.some((d) => host === d || host.endsWith("." + d))) return platform;
  }
  // Pinterest ke mulki domain (pinterest.co.uk waghera)
  if (/^pinterest\.[a-z.]+$/.test(host)) return "pinterest";
  return null;
}

// ---- chhoti madadgaar cheezein ------------------------------

const BROWSER_UA =
  "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Mobile Safari/537.36";

function applyCors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "*");
  res.setHeader("Access-Control-Max-Age", "86400");
  res.setHeader("Vary", "Origin");
}

function reply(res, statusCode, payload) {
  applyCors(res);
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify({ ...BRAND, ...payload }, null, 2));
}

// Timeout ke saath JSON fetch — provider hang ho to hum bhi hang nahi hote.
async function getJson(url, options = {}, timeoutMs = 20000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      redirect: "follow",
    });
    const text = await response.text();
    try {
      return JSON.parse(text);
    } catch {
      return null; // JSON nahi aaya to provider fail samjho
    }
  } finally {
    clearTimeout(timer);
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---- providers (free third-party services) -------------------
// Har provider ya to result deta hai ya null; null par agla try hota hai.

// TikTok ke liye pehla raasta: tikwm seedha video link deta hai.
async function fromTikwm(videoUrl) {
  const data = await getJson(`https://www.tikwm.com/api/?url=${encodeURIComponent(videoUrl)}`, {
    headers: {
      "User-Agent": BROWSER_UA,
      Accept: "application/json, text/plain, */*",
      Referer: "https://www.tikwm.com/",
      Origin: "https://www.tikwm.com",
    },
  });
  const item = data?.code === 0 ? data.data : null;
  if (!item?.play) return null;

  const formats = [];
  if (item.hdplay) {
    formats.push({ quality: "HD", type: "video", extension: "mp4", download_url: item.hdplay });
  }
  formats.push({ quality: "Standard", type: "video", extension: "mp4", download_url: item.play });
  if (item.music) {
    formats.push({ quality: "Audio Only", type: "audio", extension: "mp3", download_url: item.music });
  }

  return {
    source: "tikwm",
    title: item.title || "TikTok Video",
    thumbnail: item.cover || null,
    author: item.author?.nickname || null,
    duration: item.duration ?? null,
    video: item.hdplay || item.play,
    video_hd: item.hdplay || null,
    music: item.music || null,
    formats,
  };
}

// Baqi sab platforms (aur TikTok fallback) ke liye: savemedia.
// Is ke formats usi ke download endpoint se download hote hain.
async function fromSavemedia(videoUrl) {
  const data = await getJson("https://savemedia.site/api/fetch.php", {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": BROWSER_UA },
    body: JSON.stringify({ url: videoUrl }),
  });
  if (!Array.isArray(data?.formats) || data.formats.length === 0) return null;

  const formats = data.formats.map((f) => {
    const extension = f.ext || "mp4";
    const formatId = f.format_id || "best";
    const quality = String(f.quality || "Standard").replace(/^[^\w]+/, "").trim() || "Standard";
    return {
      quality,
      type: f.type || "video",
      extension,
      download_url:
        "https://savemedia.site/api/download.php" +
        `?url=${encodeURIComponent(videoUrl)}` +
        `&format=${encodeURIComponent(formatId)}` +
        `&ext=${encodeURIComponent(extension)}`,
    };
  });

  return {
    source: "savemedia",
    title: data.title || "Video File",
    thumbnail: data.thumbnail || null,
    author: data.uploader || null,
    duration: data.duration || null,
    video: formats[0].download_url,
    formats,
  };
}

// Platform ke hisaab se providers ki tarteeb.
async function resolveVideo(platform, videoUrl) {
  const attempts =
    platform === "tiktok"
      ? [fromTikwm, fromSavemedia, fromTikwm] // tikwm free limit 1 req/sec hai, aakhir mein ek retry
      : [fromSavemedia];

  for (let i = 0; i < attempts.length; i++) {
    if (i === attempts.length - 1 && attempts.length > 1) await sleep(1200);
    const result = await attempts[i](videoUrl).catch(() => null);
    if (result) return result;
  }
  return null;
}

// ---- asal handler ---------------------------------------------

export default async function handler(req, res) {
  // Browser preflight
  if (req.method === "OPTIONS") {
    applyCors(res);
    res.statusCode = 204;
    return res.end();
  }

  const rawUrl =
    req.query?.url || new URL(req.url, "http://localhost").searchParams.get("url");

  if (!rawUrl) {
    return reply(res, 400, {
      status: "error",
      message: "Missing url parameter. Video ka link ?url= ke saath bhejo.",
      example: "/api/download?url=https://www.tiktok.com/@username/video/1234567890",
      supported: SUPPORTED,
    });
  }

  // Sirf asal http/https link qabool hai.
  let parsed;
  try {
    parsed = new URL(String(rawUrl).trim());
  } catch {
    return reply(res, 400, {
      status: "error",
      message: "Ye sahi link nahi lagta. Poora video link bhejo, masalan https://www.tiktok.com/@user/video/123",
      supported: SUPPORTED,
    });
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return reply(res, 400, {
      status: "error",
      message: "Sirf http/https links chalte hain.",
      supported: SUPPORTED,
    });
  }

  const platform = platformOf(parsed.hostname);
  if (!platform) {
    return reply(res, 400, {
      status: "error",
      message: `Ye platform supported nahi hai. Supported: ${SUPPORTED.join(", ")}`,
      supported: SUPPORTED,
    });
  }

  try {
    const result = await resolveVideo(platform, parsed.href);
    if (!result) {
      return reply(res, 200, {
        status: "error",
        platform,
        message:
          "Video nahi mil saka. Link private ho sakta hai, delete ho chuka ho, ya service abhi busy hai — thodi dair baad phir try karo.",
        original_url: parsed.href,
      });
    }
    return reply(res, 200, {
      status: "success",
      platform,
      original_url: parsed.href,
      ...result,
    });
  } catch {
    return reply(res, 200, {
      status: "error",
      platform,
      message: "Kuch masla ho gaya video late hue. Dobara try karo.",
      original_url: parsed.href,
    });
  }
}
