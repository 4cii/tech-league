const supabase = require("../_lib/supabase");
const { getUser } = require("../_lib/auth");
const { cors } = require("../_lib/http");
const { ruleScan } = require("../../agent/scanner");
const { jobText } = require("../../agent/jobs");

const fail = (res, status, code, message) =>
  res.status(status).json({ ok: false, error: { code, message } });

module.exports = async (req, res) => {
  if (cors(req, res)) return;
  if (req.method !== "POST") return fail(res, 405, "BAD_REQUEST", "Gunakan POST");

  const user = await getUser(req);
  if (!user) return fail(res, 401, "UNAUTHORIZED", "Login dulu");

  const { draftId, finalText, confirmedRisk } = req.body || {};
  if (!draftId) return fail(res, 400, "BAD_REQUEST", "Isi draftId");

  const { data: d, error } = await supabase
    .from("drafts").select("id, job_id, draft")
    .eq("id", draftId).eq("user_id", user.id).maybeSingle();
  if (error) return fail(res, error.code === "22P02" ? 400 : 500, "DB_ERROR", error.message);
  if (!d) return fail(res, 404, "NOT_FOUND", "Draf tidak ditemukan atau sudah disetujui");

  const { data: job } = await supabase
    .from("jobs").select("*").eq("id", d.job_id).maybeSingle();
  if (!job) return fail(res, 404, "NOT_FOUND", "Loker tidak ditemukan");

  const risk = ruleScan(jobText(job));
  if (risk.level === "tinggi" && confirmedRisk !== true) {
    return fail(res, 400, "BAD_REQUEST", "Loker ini berisiko tinggi. Konfirmasi dulu dengan confirmedRisk: true");
  }

  const text = String(finalText || d.draft).trim().slice(0, 5000);
  if (text.length < 30) return fail(res, 400, "BAD_REQUEST", "Isi lamaran terlalu pendek");

  const { data: exist } = await supabase
    .from("applications").select("id")
    .eq("user_id", user.id).eq("job_id", job.id).limit(1);
  if (exist && exist.length) return fail(res, 400, "BAD_REQUEST", "Kamu sudah melamar loker ini");

  const { data: app, error: insErr } = await supabase
    .from("applications")
    .insert({ user_id: user.id, job_id: job.id, final_text: text, status: "tersimpan" })
    .select("id, status").single();
  if (insErr) return fail(res, 500, "DB_ERROR", insErr.message);

  await supabase.from("drafts").delete().eq("id", d.id);

  await supabase.from("agent_logs").insert({
    user_id: user.id,
    tool: "save_application",
    summary: `User menyetujui dan menyimpan lamaran: ${job.title}`,
    requested_approval: false,
  });

  res.json({ ok: true, data: { applicationId: app.id, status: app.status, jobId: job.id } });
};