const supabase = require("../_lib/supabase");
const { getUser } = require("../_lib/auth");
const { cors } = require("../_lib/http");
const { ruleScan } = require("../../agent/scanner");
const { jobText, draftApplication } = require("../../agent/jobs");

const fail = (res, status, code, message) =>
  res.status(status).json({ ok: false, error: { code, message } });

module.exports = async (req, res) => {
  if (cors(req, res)) return;
  if (req.method !== "POST") return fail(res, 405, "BAD_REQUEST", "Gunakan POST");

  const user = await getUser(req);
  if (!user) return fail(res, 401, "UNAUTHORIZED", "Login dulu");

  const jobId = String((req.body || {}).jobId || "").trim();
  if (!jobId) return fail(res, 400, "BAD_REQUEST", "Isi jobId");

  const { data: job, error } = await supabase
    .from("jobs").select("*").eq("id", jobId).maybeSingle();
  if (error) return fail(res, 500, "DB_ERROR", error.message);
  if (!job) return fail(res, 404, "NOT_FOUND", "Loker tidak ditemukan");

  const { data: row } = await supabase
    .from("profiles").select("data").eq("user_id", user.id).maybeSingle();
  const profile = row ? row.data : {};

  const risk = ruleScan(jobText(job));
  const draft = draftApplication(profile, job);

  const { data: saved, error: saveErr } = await supabase
    .from("drafts")
    .insert({ user_id: user.id, job_id: job.id, draft })
    .select("id").single();
  if (saveErr) return fail(res, 500, "DB_ERROR", saveErr.message);

  await supabase.from("agent_logs").insert([
    {
      user_id: user.id,
      tool: "scan_job_posting",
      summary: `Memindai ${job.title}: risiko ${risk.level} (skor ${risk.riskScore})`,
      requested_approval: false,
    },
    {
      user_id: user.id,
      tool: "draft_application",
      summary: `Menyusun draf lamaran: ${job.title}. Menunggu persetujuan user`,
      requested_approval: true,
    },
  ]);

  res.json({
    ok: true,
    data: {
      draftId: saved.id,
      draft,
      riskLevel: risk.level,
      riskScore: risk.riskScore,
      warnings: risk.reasons.map((r) => r.detail),
      requiresConfirmation: risk.level === "tinggi",
      notes: ["Ganti teks dalam tanda [ ] sebelum menyetujui"],
    },
  });
};