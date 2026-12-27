const supabase = require("../_lib/supabase");
const { getUser } = require("../_lib/auth");
const { cors } = require("../_lib/http");

const fail = (res, status, code, message) =>
  res.status(status).json({ ok: false, error: { code, message } });

module.exports = async (req, res) => {
  if (cors(req, res)) return;
  if (req.method !== "POST") return fail(res, 405, "BAD_REQUEST", "Gunakan POST");

  const user = await getUser(req);
  if (!user) return fail(res, 401, "UNAUTHORIZED", "Login dulu");

  const { complaintId, approvedTaskIds } = req.body || {};
  if (!complaintId || !Array.isArray(approvedTaskIds) || !approvedTaskIds.every(Number.isInteger)) {
    return fail(res, 400, "BAD_REQUEST", "Kirim { complaintId, approvedTaskIds: [angka] }");
  }

  const { data: c, error } = await supabase
    .from("complaints").select("id, plan")
    .eq("id", complaintId).eq("user_id", user.id).maybeSingle();
  if (error) return fail(res, error.code === "22P02" ? 400 : 500, "DB_ERROR", error.message);
  if (!c) return fail(res, 404, "NOT_FOUND", "Keluhan tidak ditemukan");

  const valid = new Set(c.plan.map((p) => p.id));
  const ids = approvedTaskIds.filter((id) => valid.has(id));
  const status = ids.length ? "disetujui" : "ditolak";

  const { error: upErr } = await supabase
    .from("complaints").update({ approved_task_ids: ids, status }).eq("id", c.id);
  if (upErr) return fail(res, 500, "DB_ERROR", upErr.message);

  await supabase.from("agent_logs").insert({
    user_id: user.id,
    tool: "approve_plan",
    summary: ids.length ? `User menyetujui ${ids.length} langkah` : "User menolak rencana",
    requested_approval: false,
  });

  res.json({ ok: true, data: { complaintId: c.id, status, approvedTaskIds: ids } });
};