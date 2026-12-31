const API = 'https://tech-league.vercel.app';
const db = supabase.createClient('https://nvntxqabwbpstqlpgfkn.supabase.co', 'sb_publishable_NjO1gvvSzuGrZO9PTLrFYg_nRze2D6e');
const $ = id => document.getElementById(id);
let modeMasuk = false;
let nomor = 0;

// ===== soal tes =====
const soal = [
    ['status', 'Kamu sekarang lagi di tahap apa?', ['SMK (akan magang)', 'Mahasiswa', 'Baru lulus']],
    ['minat', 'Bidang apa yang kamu suka?', ['Desain/kreatif', 'Coding/teknologi', 'Administrasi/data', 'Melayani orang', 'Jualan/bisnis']],
    ['tujuan', 'Lagi cari yang seperti apa?', ['Magang', 'Kerja pertama (full-time)', 'Part-time']],
    ['lokasi', 'Mau kerja di mana?', ['Kudus', 'Semarang', 'Jepara', 'Remote/online']],
    ['gaji', 'Harapan uang saku atau gajimu?', ['Uang saku magang', 'Rp1-2 juta', 'Rp2-3 juta', 'Rp3 juta ke atas']],
    ['kesiapan', 'Sudah siap melamar?', ['Belum punya CV', 'Punya CV, belum portofolio', 'CV dan portofolio siap']]
];

$('daftar-soal').innerHTML = soal.map(([id, tanya, pilihan], i) => `
    <div class="soal">
        <small>Pertanyaan ${i + 1} dari ${soal.length}</small>
        <h3>${tanya}</h3>
        ${pilihan.map(p => `
            <label class="pilihan">
                <input type="radio" name="${id}" value="${p}" required> ${p}
            </label>`).join('')}
        <input type="hidden" id="${id}">
    </div>`).join('');

const kotak = document.querySelectorAll('#daftar-soal .soal');

function tampilkan() {
    kotak.forEach((el, i) => el.hidden = i !== nomor);
    const terjawab = kotak[nomor].querySelector('input:checked') !== null;
    const terakhir = nomor === soal.length - 1;

    $('kembali').hidden = nomor === 0;
    $('lanjut').hidden = terakhir;
    $('hasil').hidden = !terakhir;
    $('lanjut').disabled = !terjawab;
    $('hasil').disabled = !(terakhir && terjawab);
}

$('daftar-soal').addEventListener('change', e => {
    $(e.target.name).value = e.target.value;
    tampilkan();
});

$('lanjut').addEventListener('click', () => { nomor++; tampilkan(); });
$('kembali').addEventListener('click', () => { nomor--; tampilkan(); });

tampilkan();

// ===== daftar & masuk =====
$('ganti').addEventListener('click', () => {
    modeMasuk = !modeMasuk;
    $('judul').textContent = modeMasuk ? 'Masuk lagi, yuk' : 'Buat akun dulu, yuk';
    $('sub').textContent = modeMasuk ? 'Lanjutkan cari loker.' : 'Habis ini ada tes singkat, 6 pertanyaan.';
    $('label-nama').hidden = modeMasuk;
    $('nama').disabled = modeMasuk;
    $('password').autocomplete = modeMasuk ? 'current-password' : 'new-password';
    $('tombol').textContent = modeMasuk ? 'Masuk' : 'Daftar dan mulai tes';
    $('tanya').textContent = modeMasuk ? 'Belum punya akun?' : 'Sudah punya akun?';
    $('ganti').textContent = modeMasuk ? 'Daftar' : 'Masuk';
    $('pesan').textContent = '';
});

$('form-akun').addEventListener('submit', async e => {
    e.preventDefault();
    $('pesan').textContent = 'Sebentar...';

    const email = $('email').value;
    const password = $('password').value;
    const { data, error } = modeMasuk
        ? await db.auth.signInWithPassword({ email, password })
        : await db.auth.signUp({ email, password, options: { data: { name: $('nama').value } } });

    if (error) return $('pesan').textContent = error.message;
    if (!data.session) return $('pesan').textContent = 'Cek email untuk konfirmasi, lalu masuk.';

    localStorage.setItem('token', data.session.access_token);
    if (modeMasuk) return location.href = 'dashboard.html';

    $('bagian-akun').hidden = true;
    $('bagian-tes').hidden = false;
    window.scrollTo(0, 0);
});

// ===== kirim hasil tes =====
$('form-tes').addEventListener('submit', async e => {
    e.preventDefault();
    $('pesan-tes').textContent = 'Menyimpan...';

    try {
        const res = await fetch(API + '/api/profile', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${localStorage.getItem('token')}`
            },
            body: JSON.stringify({
                education: $('status').value,
                interests: $('minat').value,
                goal: $('tujuan').value,
                location: $('lokasi').value,
                salary: $('gaji').value,
                readiness: $('kesiapan').value
            })
        });
        const json = await res.json();
        if (!json.ok) return $('pesan-tes').textContent = json.error.message;
        location.href = 'dashboard.html';
    } catch {
        $('pesan-tes').textContent = 'Gagal terhubung ke server.';
    }
});

if (location.hash === '#tes' && localStorage.getItem('token')) {
    $('bagian-akun').hidden = true;
    $('bagian-tes').hidden = false;
}