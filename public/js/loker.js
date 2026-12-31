const API = "https://tech-league.vercel.app";
const grid = document.querySelector(".grid");
const form = document.querySelector(".cari");
const input = form.querySelector("input");
const lokasi = form.querySelector("select");

function el(tag, text = "", className = "") {
  const e = document.createElement(tag);
  e.textContent = text;
  e.className = className;
  return e;
}

function kartu(job, i) {
  const warna = ["biru", "krem", "kuning"][i % 3];
  const card = el("article", "", "card " + warna);

  if (i === 0 && job.matchScore !== null) {
    card.className = "card utama";
    card.append(el("em", "Paling cocok buat kamu"));
  }

  const company = el("div", "", "company");
  const info = el("div");
  info.append(el("small", job.company), el("h3", job.title));
  company.append(el("b", job.company[0]), info);

  const tag = el("p", "", "tag");
  tag.append(el("span", "Risiko " + job.riskLevel));
  if (job.matchScore !== null) tag.append(el("span", job.matchScore + "% cocok"));

  const bawah = el("div", "", "bawah");
  const link = el("a", "Lihat detail →");
  link.href = "detail.html?id=" + encodeURIComponent(job.id);
  bawah.append(el("small", `${job.location} - ${job.salary}`), link);

  card.append(company, tag, bawah);
  return card;
}

const PER_HALAMAN = 11;
const tabs = document.querySelectorAll(".filter button");
const halaman = document.querySelector(".halaman");

let semua = [];
let tab = "Semua";
let page = 1;
let kata = "";
let kota = "";

const cocokTab = {
  "Semua": () => true,
  "Magang": (j) => /magang/i.test(j.title),
  "Fresh graduate": (j) => !/magang/i.test(j.title),
  "Remote": (j) => /remote|online|dari rumah/i.test(j.location),
};

function tampil() {
  const hasil = semua.filter((j) =>
    cocokTab[tab](j) &&
    `${j.title} ${j.company} ${j.location}`.toLowerCase().includes(kata) &&
    String(j.location).toLowerCase().includes(kota)
  );

  const total = Math.ceil(hasil.length / PER_HALAMAN);
  const mulai = (page - 1) * PER_HALAMAN;
  const potong = hasil.slice(mulai, mulai + PER_HALAMAN);

  grid.replaceChildren(...potong.map((j, i) => kartu(j, mulai + i)));
  if (!hasil.length) grid.textContent = "Loker tidak ditemukan.";

  document.querySelector("h1").innerHTML = `${hasil.length} loker cocok buat <span>kamu</span>`;
  document.querySelector(".filter small").textContent = hasil.length
    ? `Menampilkan ${mulai + 1}-${mulai + potong.length} dari ${hasil.length}`
    : "";

  halaman.replaceChildren();
  if (total < 2) return;
  for (let n = 1; n <= total; n++) tombol(n, n);
  if (page < total) tombol("Berikutnya →", page + 1);
}

function tombol(teks, tujuan) {
  const b = el("button", teks, teks === page ? "active" : "");
  b.onclick = () => { page = tujuan; tampil(); scrollTo(0, 0); };
  halaman.append(b);
}

tabs.forEach((b) => {
  b.onclick = () => {
    tabs.forEach((t) => t.classList.toggle("active", t === b));
    tab = b.textContent.trim();
    page = 1;
    tampil();
  };
});

const cari = () => {
  kata = input.value.trim().toLowerCase();
  kota = lokasi.selectedIndex > 0 ? lokasi.value.toLowerCase() : "";
  page = 1;
  tampil();
};
form.querySelector("button").onclick = cari;
form.onsubmit = (e) => { e.preventDefault(); cari(); };

async function muat() {
  const token = localStorage.getItem("token");
  const res = await fetch(API + "/api/jobs", {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  const json = await res.json();
  if (!json.ok) return (grid.textContent = json.error.message);
  semua = json.data;
  tampil();
  const top = semua.find((j) => j.riskLevel !== "tinggi" && j.matchScore !== null);
  document.querySelector(".sub").textContent = top
    ? "Dipilih sesuai hasil tesmu: " + top.title
    : "Isi tes dulu biar lokernya sesuai minatmu.";
}

muat();