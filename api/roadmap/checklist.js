const supabase = require("../_lib/supabase");
const { getUser } = require("../_lib/auth");
const { cors } = require("../_lib/http");

const fail = (res, status, code, message) =>
  res.status(status).json({ ok: false, error: { code, message } });

module.exports = async (req, res) => {
  if (cors(req, res)) return;
  if (req.method !== "PATCH") return fail(res, 405, "BAD_REQUEST", "Gunakan PATCH");

  const user = await getUser(req);
  if (!user) return fail(res, 401, "UNAUTHORIZED", "Login dulu");

  const { id, done } = req.body || {};
  if (!Number.isInteger(id) || typeof done !== "boolean") {
    return fail(res, 400, "BAD_REQUEST", "Kirim { id: angka, done: true/false }");
  }

  const { data: row, error } = await supabase
    .from("profiles").select("data").eq("user_id", user.id).maybeSingle();
  if (error) return fail(res, 500, "DB_ERROR", error.message);
  if (!row) return fail(res, 404, "NOT_FOUND", "Selesaikan wawancara dulu");

  const set = new Set(row.data.checklistDone || []);
  if (done) set.add(id); else set.delete(id);

  const { error: upErr } = await supabase
    .from("profiles")
    .update({ data: { ...row.data, checklistDone: [...set] }, updated_at: new Date().toISOString() })
    .eq("user_id", user.id);
  if (upErr) return fail(res, 500, "DB_ERROR", upErr.message);

  res.json({ ok: true, data: { id, done } });
};