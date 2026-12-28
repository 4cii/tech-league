const dns = require("dns").promises;
const net = require("net");

const MAX_BYTES = 300000;
const MAX_REDIRECTS = 3;

const bad = (m) => Object.assign(new Error(m), { safe: true });

function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    );
  }
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase();
    return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") ||
      v.startsWith("fe80") || v.startsWith("::ffff:");
  }
  return true;
}

async function assertPublicHost(hostname) {
  const host = hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw bad("Alamat internal tidak diizinkan");
    return;
  }
  if (!host.includes(".")) throw bad("Nama situs tidak valid");
  const addrs = await dns.lookup(host, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) {
    throw bad("Alamat internal tidak diizinkan");
  }
}

function parseUrl(input) {
  const raw = String(input).trim();
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) && !/^https?:\/\//i.test(raw)) {
    throw bad("Hanya tautan http atau https yang didukung");
  }
  let u;
  try {
    u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch (e) {
    throw bad("Tautan tidak valid");
  }
  if (u.username || u.password) throw bad("Tautan dengan username tidak diizinkan");
  if (u.port && !["80", "443"].includes(u.port)) throw bad("Port tidak diizinkan");
  return u;
}

async function readLimited(res) {
  const reader = res.body.getReader();
  const chunks = [];
  let received = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.length;
    chunks.push(Buffer.from(value));
    if (received > MAX_BYTES) {
      await reader.cancel();
      break;
    }
  }
  return Buffer.concat(chunks).toString("utf8");
}

function htmlToText(html) {
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "";
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
  return `${title.trim()}\n${text}`.slice(0, 6000);
}

async function readPage(input) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4000);
  try {
    let u = parseUrl(input);
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      await assertPublicHost(u.hostname);
      const res = await fetch(u.toString(), {
        redirect: "manual",
        signal: ctrl.signal,
        headers: {
          "user-agent": "Mozilla/5.0 (compatible; JalurKerjaBot/1.0)",
          accept: "text/html,text/plain",
        },
      });

      const loc = res.headers.get("location");
      if (res.status >= 300 && res.status < 400 && loc) {
        u = parseUrl(new URL(loc, u).toString());
        continue;
      }
      if (!res.ok) return { ok: false, note: `Situs menjawab status ${res.status}` };

      const type = String(res.headers.get("content-type") || "").toLowerCase();
      if (!type.includes("text/html") && !type.includes("text/plain")) {
        return { ok: false, note: "Tautan bukan halaman teks" };
      }

      const text = htmlToText(await readLimited(res));
      if (text.length < 80) {
        return { ok: false, note: "Isi halaman terlalu sedikit atau dimuat lewat JavaScript" };
      }
      return { ok: true, text, finalUrl: u.toString() };
    }
    return { ok: false, note: "Terlalu banyak pengalihan" };
  } catch (e) {
    const note = e.safe
      ? e.message
      : e.name === "AbortError"
      ? "Melebihi batas waktu"
      : e.code === "ENOTFOUND"
      ? "Alamat situs tidak ditemukan"
      : "Halaman tidak dapat dibaca";
    return { ok: false, note };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { readPage };