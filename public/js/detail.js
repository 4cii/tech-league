{
  const API = "https://tech-league.vercel.app";
  const id = new URLSearchParams(location.search).get("id");
  const $ = (s) => document.querySelector(s);
  const token = localStorage.getItem("token");
  const auth = token ? { Authorization: `Bearer ${token}` } : {};

  const el = (tag, text) => {
    const e = document.createElement(tag);
    e.textContent = text;
    return e;
  };
  const list = (items) => {
    const ul = el("ul", "");
    ul.append(...items.map((t) => el("li", t)));
    return ul;
  };

  async function muat() {
    if (!id) return ($("main h1").textContent = "Pilih loker dari halaman lowongan.");
    const res = await fetch(`${API}/api/jobs?id=${encodeURIComponent(id)}`, { headers: auth });
    const json = await res.json();
    if (!json.ok) return ($("main h1").textContent = json.error.message);
    const j = json.data;
    const [nama, info] = document.querySelectorAll(".atas .perusahaan");

    $(".inisial").textContent = j.company[0];
    nama.textContent = j.company;
    info.textContent = `${j.location} · ${j.salary}`;
    $(".atas h1").textContent = j.title;
    $(".atas .tag").replaceChildren(el("span", "Risiko " + j.riskLevel));

    if (j.matchScore === null) $(".atas em").remove();
    else $(".atas em").textContent = j.matchScore + "% cocok";

    $(".isi article").replaceChildren(
      el("h2", "Tentang pekerjaan"), el("p", j.description),
      el("h2", "Kualifikasi"), list([].concat(j.requirements || [])),
      el("h2", "Kontak"), el("p", j.contact)
    );

    $(".cocok ul").replaceWith(
      list(j.matchReasons.length ? j.matchReasons : ["Isi tes dulu untuk lihat kecocokan."])
    );

    // data perusahaan belum ada di API
    document.querySelectorAll(".samping section")[2].remove();

    const scan = $(".btn-kuning");
    scan.onclick = () => {
      const hasil = list(j.riskReasons.map((r) => r.detail));
      scan.replaceWith(
        el("h3", `Risiko ${j.riskLevel} (${j.riskScore}/100)`),
        hasil,
        list(j.riskAdvice)
      );
    };
  }

  muat();
}