const jobText = (j) =>
  [
    j.title,
    j.company,
    j.location,
    j.salary,
    j.description,
    Array.isArray(j.requirements) ? j.requirements.join(", ") : "",
    j.contact,
  ]
    .filter(Boolean)
    .join("\n");

const GROUPS = [
  { test: /desain|kreatif/, label: "Desain/kreatif", words: ["desain", "grafis", "kreatif", "konten", "media sosial", "canva", "figma", "poster"] },
  { test: /coding|teknologi/, label: "Coding/teknologi", words: ["web", "developer", "program", "html", "javascript", "coding", "komputer", "software", "teknologi"] },
  { test: /administrasi|data/, label: "Administrasi/data", words: ["administrasi", "admin", "arsip", "gudang", "surat", "excel", "input data", "stok"] },
  { test: /melayani/, label: "Melayani orang", words: ["customer", "pelanggan", "layanan", "barista", "melayani", "chat"] },
  { test: /jualan|bisnis/, label: "Jualan/bisnis", words: ["sales", "penjualan", "toko", "marketplace", "pesanan", "jualan"] },
];

function scoreMatch(profile, job, riskLevel) {
  const text = jobText(job).toLowerCase();
  const title = String(job.title || "").toLowerCase();
  const reasons = [];
  let score = 30;

  const interests = []
    .concat(profile.interests || [])
    .join(" ")
    .toLowerCase();
  const group = GROUPS.find((g) => g.test.test(interests));
  if (group && group.words.some((w) => text.includes(w))) {
    score += 35;
    reasons.push(`Sesuai minat: ${group.label}`);
  }

  const goal = String(profile.goal || "").toLowerCase();
  if (goal.includes("magang")) {
    if (title.includes("magang")) {
      score += 15;
      reasons.push("Sesuai tujuan: magang");
    }
  } else if (goal.includes("full")) {
    if (!title.includes("magang")) {
      score += 15;
      reasons.push("Sesuai tujuan: kerja penuh waktu");
    }
  } else if (goal.includes("part")) {
    if (/part[-\s]?time|paruh waktu|shift|sore/.test(text)) {
      score += 15;
      reasons.push("Jam kerja fleksibel (cocok untuk part-time)");
    }
  }

  const loc = String(profile.location || "").toLowerCase();
  const jobLoc = String(job.location || "").toLowerCase();
  if (loc.includes("remote")) {
    if (/remote|online|hybrid|dari rumah/.test(jobLoc)) {
      score += 15;
      reasons.push("Bisa dikerjakan jarak jauh");
    }
  } else if (loc && jobLoc.includes(loc)) {
    score += 15;
    reasons.push(`Lokasi cocok: ${job.location}`);
  }

  score = Math.min(score, 100);
  if (riskLevel === "tinggi") {
    score = Math.min(score, 20);
    reasons.unshift("Skor dibatasi karena loker berisiko tinggi");
  } else if (riskLevel === "sedang") {
    score = Math.min(score, 60);
    reasons.unshift("Skor dibatasi karena ada tanda yang perlu diwaspadai");
  }

  return { score, reasons };
}

function draftApplication(profile, job) {
  const p = profile || {};
  const readiness = String(p.readiness || "").toLowerCase();
  const lines = [
    "Kepada Yth.",
    `HRD ${job.company}`,
    "",
    "Dengan hormat,",
    "",
    `Saya [Nama Lengkap]${p.education ? `, berstatus ${p.education}` : ""}, bermaksud melamar posisi ${job.title} di ${job.company}${job.location ? ` (${job.location})` : ""}.`,
  ];

  if (p.interests) {
    lines.push(`Saya memiliki minat pada bidang ${String(p.interests).toLowerCase()} dan ingin mengembangkannya melalui posisi ini.`);
  }
  lines.push("Saya siap mengikuti proses seleksi dan wawancara sesuai ketentuan perusahaan, serta bersedia belajar dan bekerja dengan penuh tanggung jawab.");
  lines.push(
    readiness.includes("belum punya cv")
      ? "Bersama surat ini saya lampirkan CV saya. [Lampirkan CV sebelum mengirim]"
      : "Bersama surat ini saya lampirkan CV dan data pendukung saya."
  );
  lines.push("", "Terima kasih atas waktu dan perhatian Bapak/Ibu.", "", "Hormat saya,", "[Nama Lengkap]", "[Nomor HP / Email]");

  return lines.join("\n");
}

module.exports = { jobText, scoreMatch, draftApplication };