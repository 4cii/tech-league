const supabase = require("./_lib/supabase");

module.exports = async (req, res) => {
  const { error } = await supabase.from("jobs").select("id").limit(1);
  if (error) {
    return res.status(500).json({ ok: false, error: { code: "DB_ERROR", message: error.message } });
  }
  res.json({ ok: true, data: "Koneksi database oke" });
};