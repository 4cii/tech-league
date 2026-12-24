module.exports = async (req, res) => {
  const env = {
    SUPABASE_URL: !!process.env.SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
  };

  try {
    const supabase = require("./_lib/supabase");
    const { error } = await supabase.from("jobs").select("id").limit(1);
    if (error) throw new Error(error.message);
    res.json({ ok: true, data: "Koneksi database oke", env });
  } catch (e) {
    res.status(500).json({
      ok: false,
      error: { code: "CHECK_FAILED", message: e.message },
      env,
    });
  }
};