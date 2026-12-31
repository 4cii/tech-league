//Isinya: pengecekan umur domain (RDAP), pencocokan dengan daftar perusahaan terverifikasi, deteksi link pendek, dan deteksi "mengaku perusahaan lain".
const { ruleScan } = require("./scanner");

const FREE_MAIL = new Set([
  "gmail.com", "yahoo.com", "yahoo.co.id", "ymail.com",
  "hotmail.com", "outlook.com", "rocketmail.com", "icloud.com",
]);
const SHORTENERS = new Set([
  "bit.ly", "tinyurl.com", "s.id", "cutt.ly", "rebrand.ly", "shorturl.at", "is.gd",
]);
// Domain yang tidak perlu dicek umurnya
const SKIP_AGE = new Set([
  ...FREE_MAIL, "wa.me", "t.me", "linkedin.com", "instagram.com", "facebook.com",
  "tiktok.com", "jobstreet.co.id", "glints.com", "kalibrr.com", "google.com",
]);
const RESERVED = /\.(example|test|invalid|localhost)$/;
const MULTI = ["co.id", "web.id", "my.id", "sch.id", "ac.id", "go.id", "or.id"];
const TLDS =
  "co\\.id|web\\.id|my\\.id|sch\\.id|ac\\.id|go\\.id|or\\.id|com|id|net|org|xyz|top|site|online|info|biz|link|click|shop|store|app|io|me|ly|example";
const DOMAIN_RE = new RegExp(`\\b((?:[a-z0-9-]+\\.)+(?:${TLDS}))\\b`, "g");

// Sama dengan aturan di scanner.js
const levelOf = (s) => (s >= 60 ? "tinggi" : s >= 25 ? "sedang" : "rendah");

function registrable(host) {
  const parts = host.split(".");
  const last2 = parts.slice(-2).join(".");
  if (MULTI.includes(last2) && parts.length >= 3) return parts.slice(-3).join(".");
  return last2;
}

function extractDomains(text) {
  const t = String(text || "").toLowerCase().replace(/\bwww\./g, "");
  const found = new Set();
  DOMAIN_RE.lastIndex = 0;
  let m;
  while ((m = DOMAIN_RE.exec(t))) found.add(registrable(m[1]));
  return [...found].slice(0, 5);
}

// Hanya mengirim NAMA DOMAIN ke layanan RDAP publik. Halaman milik user tidak pernah kita buka.
// Server registry dicoba lebih dulu (lebih jarang memblokir), lalu rdap.org sebagai cadangan.
const RDAP_REGISTRY = {
  com: "https://rdap.verisign.com/com/v1/domain/",
  net: "https://rdap.verisign.com/net/v1/domain/",
  org: "https://rdap.publicinterestregistry.org/rdap/domain/",
  xyz: "https://rdap.centralnic.com/xyz/domain/",
  id: "https://rdap.pandi.id/rdap/domain/",
};
const RDAP_UA = "JalurKerja-Scanner/1.0 (+https://tech-league.vercel.app)";
const RDAP_TIMEOUT_MS = 2000; // dua percobaan maksimal ±4 detik, aman untuk batas fungsi Vercel Hobby

async function rdapGet(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), RDAP_TIMEOUT_MS);
  try {
    return await fetch(url, {
      headers: { accept: "application/rdap+json", "user-agent": RDAP_UA },
      signal: ctrl.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function checkDomainAge(domain) {
  const tld = domain.split(".").pop();
  const name = encodeURIComponent(domain);
  const urls = [];
  if (RDAP_REGISTRY[tld]) urls.push({ url: RDAP_REGISTRY[tld] + name, registry: true });
  urls.push({ url: `https://rdap.org/domain/${name}`, registry: false });

  let lastNote = "Pemeriksaan domain gagal atau melebihi batas waktu";
  for (const u of urls) {
    try {
      const r = await rdapGet(u.url);
      if (r.status === 404 && u.registry) {
        return { domain, checked: false, note: "Domain tidak ditemukan di registry (404)" };
      }
      if (!r.ok) {
        lastNote = `RDAP tidak tersedia (status ${r.status})`;
        continue;
      }
      const data = await r.json();
      const ev = (data.events || []).find((e) => e.eventAction === "registration");
      if (!ev || !ev.eventDate) return { domain, checked: false, note: "Tanggal pendaftaran tidak tersedia" };
      const ageDays = Math.floor((Date.now() - new Date(ev.eventDate).getTime()) / 86400000);
      return { domain, checked: true, registeredAt: ev.eventDate, ageDays };
    } catch (e) {
      lastNote = "Pemeriksaan domain gagal atau melebihi batas waktu";
    }
  }
  return { domain, checked: false, note: lastNote };
}

async function analyzeDomains({ text, url, companies }) {
  const all = extractDomains(`${text || ""}\n${url || ""}`);
  const reasons = [];
  const advice = new Set();
  const domainChecks = [];
  const toolsCalled = [];
  let extra = 0;

  if (!all.length) return { reasons, advice: [], extra, domainChecks, toolsCalled };

  const verified = new Map();
  for (const c of companies || []) {
    if (c.verified && c.domain) verified.set(String(c.domain).toLowerCase(), c.name);
  }

  // 1. Cocokkan dengan daftar perusahaan terverifikasi
  toolsCalled.push("lookup_company");
  for (const d of all) {
    if (verified.has(d)) {
      extra -= 15;
      reasons.push({
        layer: "tool",
        flag: "domain_terverifikasi",
        detail: `Domain ${d} terdaftar di daftar perusahaan terverifikasi (${verified.get(d)})`,
      });
    }
  }

  // 2. Mengaku perusahaan terverifikasi, tetapi kontaknya bukan domain resminya
  const t = String(text || "").toLowerCase().replace(/\s+/g, " ");
  for (const c of companies || []) {
    if (!c.verified || !c.domain) continue;
    const name = String(c.name || "").toLowerCase();
    if (name && t.includes(name) && !all.includes(String(c.domain).toLowerCase())) {
      extra += 35;
      reasons.push({
        layer: "tool",
        flag: "mengaku_perusahaan_lain",
        detail: `Menyebut ${c.name}, tetapi kontak tidak memakai domain resminya (${c.domain})`,
      });
      advice.add("Cocokkan alamat email atau situs dengan domain resmi perusahaan sebelum melamar.");
    }
  }

  // 3. Link pendek
  for (const d of all) {
    if (SHORTENERS.has(d)) {
      extra += 15;
      reasons.push({
        layer: "tool",
        flag: "link_pendek",
        detail: `Memakai link pendek (${d}) yang menyembunyikan tujuan sebenarnya`,
      });
      advice.add("Hindari link pendek. Minta alamat situs lengkap dari perusahaan.");
    }
  }

  // 4. Umur domain
  const toCheck = all
    .filter((d) => !SKIP_AGE.has(d) && !RESERVED.test(d) && !SHORTENERS.has(d) && !verified.has(d))
    .slice(0, 3);
  if (toCheck.length) {
    toolsCalled.push("check_domain_age");
    const results = await Promise.all(toCheck.map(checkDomainAge));
    for (const r of results) {
      domainChecks.push(r);
      if (!r.checked) continue;
      if (r.ageDays < 30) {
        extra += 30;
        reasons.push({
          layer: "tool",
          flag: "domain_baru",
          detail: `Domain ${r.domain} baru terdaftar ${r.ageDays} hari lalu`,
        });
        advice.add("Domain yang baru dibuat sering dipakai untuk penipuan. Periksa kredibilitas perusahaannya.");
      } else if (r.ageDays < 180) {
        extra += 15;
        reasons.push({
          layer: "tool",
          flag: "domain_muda",
          detail: `Domain ${r.domain} berumur ${r.ageDays} hari (kurang dari 6 bulan)`,
        });
      }
    }
  }

  return { reasons, advice: [...advice], extra, domainChecks, toolsCalled };
}

const GENERIC_ADVICE = ["Tidak ada ciri umum", "Jangan lanjutkan lamaran"];

async function fullScan({ text, url, companies }) {
  const content = String(text || "").trim();
  const base = content
    ? ruleScan(content.slice(0, 5000))
    : { riskScore: 0, level: "rendah", reasons: [], advice: [], toolsCalled: [] };

  const d2 = await analyzeDomains({ text: content, url, companies });

  const riskScore = Math.max(0, Math.min(100, base.riskScore + d2.extra));
  const level = levelOf(riskScore);

  const advice = new Set(
    [...base.advice, ...d2.advice].filter((a) => !GENERIC_ADVICE.some((g) => a.startsWith(g)))
  );
  if (level === "tinggi") {
    advice.add("Jangan lanjutkan lamaran sebelum kamu memverifikasi perusahaan lewat situs atau kanal resminya.");
  } else if (level === "rendah") {
    advice.add("Tidak ada ciri umum penipuan yang terdeteksi, tapi tetap verifikasi perusahaan sebelum menyerahkan data pribadi.");
  }
  if (!content) advice.add("Isi halaman tidak dibaca. Tempel teks lokernya untuk pemindaian isi.");

  return {
    riskScore,
    level,
    reasons: [...base.reasons, ...d2.reasons],
    advice: [...advice],
    domainChecks: d2.domainChecks,
    toolsCalled: [...base.toolsCalled, ...d2.toolsCalled],
  };
}

module.exports = { extractDomains, analyzeDomains, fullScan, checkDomainAge };