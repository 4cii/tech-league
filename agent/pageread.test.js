const { readPage } = require("./pageread");

(async () => {
  const urls = [
    "http://localhost/",
    "http://127.0.0.1/",
    "http://169.254.169.254/latest/meta-data",
    "http://10.0.0.5/",
    "http://[::1]/",
    "ftp://contoh.com/",
    "https://user:pass@contoh.com/",
    "https://contoh.com:8080/",
    "https://example.com",
  ];
  for (const u of urls) {
    const r = await readPage(u);
    console.log(u, "=>", r.ok ? "BERHASIL DIBACA" : r.note);
  }
})();