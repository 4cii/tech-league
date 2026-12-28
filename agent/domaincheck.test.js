const { fullScan } = require("./domaincheck");

const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();
global.fetch = async () => ({
  ok: true,
  json: async () => ({ events: [{ eventAction: "registration", eventDate: daysAgo(10) }] }),
});

const companies = [
  { name: "Studio Kreasi Nusantara", domain: "kreasinusantara.example", verified: true },
];

const cases = [
  ["domain baru", { text: "Daftar di kerjacepat-abc.com, bayaran besar" }],
  ["mengaku perusahaan lain", { text: "Studio Kreasi Nusantara buka lowongan, kirim CV ke hrd.studio@gmail.com" }],
  ["domain resmi", { text: "Studio Kreasi Nusantara buka lowongan, kirim CV ke hrd@kreasinusantara.example" }],
  ["link pendek", { text: "Daftar lewat bit.ly/loker123" }],
];

(async () => {
  for (const [name, input] of cases) {
    const r = await fullScan({ ...input, companies });
    console.log(name, "=>", r.riskScore, r.level, "|", r.reasons.map((x) => x.flag).join(", "));
  }
})();