const supabase = require("./_lib/supabase");
const { getUser } = require("./_lib/auth");
const { cors } = require("./_lib/http");
const { extractDomains } = require("../agent/domaincheck");
const { fullScan } = require("../agent/fullscan");
const { readPage } = require("../agent/pageread");

const fail = (res, status, code, message) =>
  res.status(status).json({ ok: false, error: { code, message } });

const SUMMARY = {
  rule_engine: "Memeriksa ciri penipuan pada teks loker",
  lookup_company: "Mencocokkan domain dan nama dengan daftar perusahaan terverifikasi",
  check_domain_age: "Memeriksa umur domain lewat RDAP",
  ai_analysis: "Analisis AI (Gemini) atas teks loker",
};

module.exports = async (req, res) => {
  if (cors(req, res)) return;
  if (req.method !== "POST") return fail(res, 405, "BAD_REQUEST", "Gunakan POST");

  const user = await getUser(req);
  if (!user) return fail(res, 401, "UNAUTHORIZED", "Login dulu");

  const { text = "", url = "", jobId = "" } = req.body || {};
  let content = String(text);
  const link = String(url).trim().slice(0, 500);

  if (jobId) {
    const { data: job, error } = await supabase
      .from("jobs").select("*").eq("id", jobId).maybeSingle();
    if (error) return fail(res, 500, "DB_ERROR", error.message);
    if (!job) return fail(res, 404, "NOT_FOUND", "Loker tidak ditemukan");

    const reqs = Array.isArray(job.requirements) ? job.requirements.join(", ") : "";
    content = [job.title, job.company, job.location, job.salary, job.description, reqs, job.contact]
      .filter(Boolean).join("\n");
  }

  if (!content.trim() && !link) return fail(res, 400, "BAD_REQUEST", "Isi text, url, atau jobId");
  if (!content.trim() && link && !extractDomains(link).length) {
    return fail(res, 400, "BAD_REQUEST", "Link tidak dikenali. Contoh: https://contoh.com/loker");
  }

  // Jika hanya link yang diberikan, coba baca isi halamannya
  let pageRead = null;
  if (!content.trim() && link) {
    pageRead = await readPage(link);
    if (pageRead.ok) content = pageRead.text;
  }

  const { data: companies } = await supabase
    .from("companies").select("name, domain, verified");

  const result = await fullScan({ text: content, url: link, companies: companies || [] });

  const logs = [];
  if (pageRead) {
    logs.push({
      user_id: user.id,
      tool: "read_page",
      summary: pageRead.ok
        ? "Membaca isi halaman dari tautan"
        : `Halaman tidak bisa dibaca: ${pageRead.note}`,
      requested_approval: false,
    });
  }
  for (const tool of result.toolsCalled) {
    logs.push({ user_id: user.id, tool, summary: SUMMARY[tool] || tool, requested_approval: false });
  }
  logs.push({
    user_id: user.id,
    tool: "scan_job_posting",
    summary: `Hasil pemindaian: risiko ${result.level} (skor ${result.riskScore})`,
    requested_approval: false,
  });
  await supabase.from("agent_logs").insert(logs);

  res.json({
    ok: true,
    data: { ...result, pageRead: pageRead ? { ok: pageRead.ok, note: pageRead.note || null } : null },
  });
};