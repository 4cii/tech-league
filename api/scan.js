const supabase = require("./_lib/supabase");
const { getUser } = require("./_lib/auth");
const { cors } = require("./_lib/http");
const { ruleScan } = require("../agent/scanner");

const fail = (res, status, code, message) =>
  res.status(status).json({ ok: false, error: { code, message } });

module.exports = async (req, res) => {
  if (cors(req, res)) return;
  if (req.method !== "POST") return fail(res, 405, "BAD_REQUEST", "Gunakan POST");

  const user = await getUser(req);
  if (!user) return fail(res, 401, "UNAUTHORIZED", "Login dulu");

  const { text = "", url = "", jobId = "" } = req.body || {};
  let content = String(text);

  if (jobId) {
    const { data: job, error } = await supabase
      .from("jobs").select("*").eq("id", jobId).maybeSingle();
    if (error) return fail(res, 500, "DB_ERROR", error.message);
    if (!job) return fail(res, 404, "NOT_FOUND", "Loker tidak ditemukan");

    const reqs = Array.isArray(job.requirements) ? job.requirements.join(", ") : "";
    content = [job.title, job.company, job.location, job.salary, job.description, reqs, job.contact]
      .filter(Boolean).join("\n");
  }

  if (!content.trim()) {
    return fail(res, 400, "BAD_REQUEST",
      url ? "Pemeriksaan link menyusul. Untuk sekarang tempel teks lokernya." : "Isi text atau jobId");
  }

  const result = ruleScan(content.slice(0, 5000));

  await supabase.from("agent_logs").insert({
    user_id: user.id,
    tool: "rule_engine",
    summary: `Memindai loker: risiko ${result.level} (skor ${result.riskScore})`,
    requested_approval: false,
  });

  res.json({ ok: true, data: result });
};