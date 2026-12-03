/* =========================================================
   data.js — Lapisan data terpadu.
   Semua fungsi di sini bisa dipanggil dengan cara yang SAMA
   dari halaman HTML manapun, tidak peduli CONFIG.MODE = 'local'
   atau 'api'. Percabangan mode-nya disembunyikan di sini saja.
   ========================================================= */

const DB_KEYS = {
  ANGGOTA: "haji_anggota",
  JADWAL: "haji_jadwal",
  KEGIATAN: "haji_kegiatan",
  BENEFIT: "haji_benefit",
  PROFIL: "haji_profil",
  PENDAFTARAN: "haji_pendaftaran",
  GALERI: "haji_galeri",
  SESSION: "haji_session",   // { id, nama, email } - dipakai di kedua mode
  TOKEN: "haji_token",       // hanya dipakai saat MODE = 'api'
};

/* ---------- Helper localStorage ---------- */
function dbGet(key, fallback) {
  const raw = localStorage.getItem(key);
  if (!raw) return fallback;
  try { return JSON.parse(raw); } catch (e) { return fallback; }
}
function dbSet(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
function uid(prefix = "id") { return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}`; }

/* ---------- Deteksi mode aktif (hybrid) ----------
   CONFIG.MODE = 'auto' -> coba hubungi backend; kalau tidak merespons
   dalam beberapa detik, otomatis pakai data lokal (localStorage).
   Hasil deteksi disimpan di sessionStorage agar konsisten per sesi. */
const MODE_KEY = "haji_mode_aktif";
let _modeAktif = null;

async function modeAktif() {
  if (_modeAktif) return _modeAktif;
  if (CONFIG.MODE !== "auto") return (_modeAktif = CONFIG.MODE);

  const cached = sessionStorage.getItem(MODE_KEY);
  if (cached) return (_modeAktif = cached);

  let hasil = "local";
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), CONFIG.API_TIMEOUT_MS || 1500);
    const res = await fetch(`${CONFIG.API_BASE_URL}/benefit`, { signal: ctrl.signal });
    clearTimeout(timer);
    if (res.ok) hasil = "api";
  } catch (e) {
    hasil = "local"; // backend mati / tidak bisa dijangkau
  }
  sessionStorage.setItem(MODE_KEY, hasil);
  return (_modeAktif = hasil);
}
async function isApi() { return (await modeAktif()) === "api"; }

/* ---------- Helper panggil API backend (dipakai saat MODE = 'api') ---------- */
async function apiFetch(path, options = {}) {
  const token = localStorage.getItem(DB_KEYS.TOKEN);
  const res = await fetch(`${CONFIG.API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const pesan = Array.isArray(body.message) ? body.message.join(", ") : body.message;
    throw new Error(pesan || "Terjadi kesalahan saat menghubungi server.");
  }
  return body;
}

/* ---------- Helper konversi status enum backend -> teks Indonesia ---------- */
function mapStatusKeanggotaan(s) {
  const map = {
    MENUNGGU_VERIFIKASI: "Menunggu Verifikasi",
    AKTIF: "Aktif",
    DITOLAK: "Ditolak",
    NONAKTIF: "Nonaktif",
  };
  return map[s] || s;
}
function mapStatusPendaftaran(s) {
  const map = {
    PENDING: "Menunggu",
    MENUNGGU_PEMBAYARAN: "Menunggu Pembayaran",
    TERKONFIRMASI: "Terkonfirmasi",
    DIBATALKAN: "Dibatalkan",
  };
  return map[s] || s;
}

/* ---------- Adapter: samakan bentuk data dari API dengan bentuk data lokal,
   supaya semua kode render di halaman HTML tidak perlu berubah ---------- */
function adaptKegiatanFromApi(k) {
  return { id: k.id, nama: k.namaKegiatan, kategori: k.jenis, kategoriId: k.kategoriId, deskripsi: k.deskripsi };
}
function adaptJadwalFromApi(j) {
  return {
    id: j.id,
    tanggalMulai: j.tanggalMulai,
    tanggalSelesai: j.tanggalSelesai,
    lokasi: j.lokasi,
    kuota: j.kuota,
    kuotaTerisi: j.kuotaTerisi,
    kegiatanIds: (j.kegiatan || []).map((k) => k.id),
    status: j.status,
  };
}
function adaptBenefitFromApi(b) {
  return { id: b.id, judul: b.judulBenefit, deskripsi: b.deskripsi };
}
function adaptProfilFromApi(p) {
  return {
    id: p.id,
    namaBalai: p.namaBalai,
    sejarah: p.sejarah,
    // visiMisi dari backend berformat "Visi: ...\nMisi:\n1. ...\n2. ..."
    visi: (p.visiMisi || "").split(/\n?Misi:/)[0].replace(/^Visi:\s*/, ""),
    misi: ((p.visiMisi || "").split(/\n?Misi:/)[1] || "")
      .split("\n").map((m) => m.replace(/^\d+\.\s*/, "").trim()).filter(Boolean),
    alamat: p.alamat,
    kontak: p.kontak,
    jamLayanan: "",
    galeri: p.galeri || [],
  };
}
function adaptAnggotaFromApi(a) {
  return {
    id: a.id,
    nik: a.nik,
    namaLengkap: a.namaLengkap,
    email: a.email,
    noHp: a.noHp,
    status: mapStatusKeanggotaan(a.statusKeanggotaan),
    role: a.role ? a.role.nama : "ANGGOTA",
    tanggalDaftar: a.createdAt,
  };
}

/* =========================================================
   DATA DUMMY (dipakai saat backend tidak aktif)
   Semua data di bawah ini FIKTIF, hanya untuk keperluan demo.
   Naikkan DATA_VERSION bila data dummy diubah agar browser
   memuat ulang data terbaru.
   ========================================================= */
const DATA_VERSION = "dummy-v2";

// Detail tambahan tiap kegiatan (ditampilkan di kegiatan-detail.html)
const DETAIL_KEGIATAN = {
  "Pengantar Fikih Haji": {
    "deskripsiLengkap": "Kelas pembuka yang mengenalkan dasar-dasar fikih haji: pengertian, syarat wajib, rukun, wajib, dan sunnah haji beserta dalilnya dari Al-Qur'an dan hadis.",
    "tujuan": [
      "Memahami kedudukan ibadah haji dalam Islam",
      "Membedakan rukun, wajib, dan sunnah haji",
      "Mengenal jenis-jenis manasik haji"
    ],
    "materi": [
      "Dasar hukum haji (QS. Ali Imran: 97)",
      "Syarat wajib & syarat sah",
      "Rukun dan wajib haji",
      "Haji tamattu', ifrad, qiran"
    ],
    "durasi": "2 × 90 menit",
    "pemateri": "Ust. H. Ahmad Mudzakir, Lc.",
    "tempat": "Ruang kelas manasik",
    "perlengkapan": [
      "Buku manasik",
      "Alat tulis"
    ]
  },
  "Tata Cara Ihram & Miqat": {
    "deskripsiLengkap": "Pembahasan rinci niat ihram, batas-batas miqat bagi jemaah Indonesia, larangan selama ihram, serta jenis dam beserta cara membayarnya.",
    "tujuan": [
      "Mengetahui miqat makani bagi jemaah Indonesia",
      "Mampu berniat ihram dengan benar",
      "Menghindari larangan ihram"
    ],
    "materi": [
      "Miqat Yalamlam, Bir Ali, dan Jeddah",
      "Sunnah sebelum ihram",
      "Larangan ihram",
      "Jenis dam dan fidyah"
    ],
    "durasi": "90 menit",
    "pemateri": "Ustdz. Hj. Siti Mardliyah, M.Pd.I.",
    "tempat": "Ruang kelas manasik",
    "perlengkapan": [
      "Buku manasik",
      "Alat tulis",
      "Kain ihram / mukena (untuk peragaan)"
    ]
  },
  "Manasik Umrah Lengkap": {
    "deskripsiLengkap": "Bimbingan urutan ibadah umrah dari miqat, tawaf, sa'i, hingga tahallul, dilengkapi tips ibadah umrah sunnah selama berada di Makkah.",
    "tujuan": [
      "Mampu melaksanakan umrah secara mandiri",
      "Memahami perbedaan umrah wajib dan sunnah",
      "Hafal urutan rukun umrah"
    ],
    "materi": [
      "Rukun umrah",
      "Urutan pelaksanaan",
      "Tahallul",
      "Adab di Masjidil Haram"
    ],
    "durasi": "90 menit",
    "pemateri": "Ust. H. Ahmad Mudzakir, Lc.",
    "tempat": "Ruang kelas manasik",
    "perlengkapan": [
      "Buku manasik",
      "Alat tulis"
    ]
  },
  "Praktik Tawaf": {
    "deskripsiLengkap": "Praktik tawaf tujuh putaran di miniatur Ka'bah, dimulai dari garis Hajar Aswad, dengan koreksi langsung dari pembimbing terkait arah, hitungan putaran, dan doa.",
    "tujuan": [
      "Mampu memulai dan mengakhiri tawaf dengan benar",
      "Melakukan idhtiba' dan raml bagi laki-laki",
      "Menjaga hitungan tujuh putaran"
    ],
    "materi": [
      "Isyarat ke Hajar Aswad",
      "Idhtiba' & raml",
      "Doa antara Rukun Yamani dan Hajar Aswad",
      "Shalat sunnah tawaf"
    ],
    "durasi": "2 jam",
    "pemateri": "Tim pembimbing praktik",
    "tempat": "Miniatur Ka'bah",
    "perlengkapan": [
      "Pakaian ihram / mukena putih",
      "Sandal",
      "Botol minum"
    ]
  },
  "Praktik Sa'i Shafa–Marwah": {
    "deskripsiLengkap": "Simulasi sa'i tujuh kali perjalanan di area replika bukit Shafa dan Marwah, termasuk lari-lari kecil di antara pilar hijau bagi laki-laki.",
    "tujuan": [
      "Memahami hitungan sa'i yang benar",
      "Mengetahui doa di Shafa dan Marwah",
      "Menjaga stamina selama sa'i"
    ],
    "materi": [
      "Memulai dari Shafa",
      "Lari kecil di pilar hijau",
      "Doa di bukit Shafa & Marwah"
    ],
    "durasi": "90 menit",
    "pemateri": "Tim pembimbing praktik",
    "tempat": "Area replika Shafa–Marwah",
    "perlengkapan": [
      "Pakaian ihram / mukena putih",
      "Sandal",
      "Botol minum"
    ]
  },
  "Simulasi Wukuf di Arafah": {
    "deskripsiLengkap": "Gladi wukuf di tenda simulasi: persiapan dari Mina, khutbah wukuf, shalat jama' qashar, serta dzikir dan doa hingga terbenam matahari.",
    "tujuan": [
      "Memahami wukuf sebagai puncak ibadah haji",
      "Mampu mengisi waktu wukuf dengan ibadah",
      "Mengenal kondisi tenda di Arafah"
    ],
    "materi": [
      "Waktu wukuf",
      "Khutbah & shalat jama' qashar",
      "Doa dan dzikir wukuf",
      "Perjalanan ke Muzdalifah"
    ],
    "durasi": "Setengah hari",
    "pemateri": "Ust. H. Ahmad Mudzakir, Lc.",
    "tempat": "Tenda simulasi Arafah",
    "perlengkapan": [
      "Pakaian ihram / mukena",
      "Buku doa",
      "Botol minum",
      "Payung"
    ]
  },
  "Praktik Mabit & Lempar Jumrah": {
    "deskripsiLengkap": "Simulasi mabit di Muzdalifah dan Mina, mengumpulkan kerikil, serta melempar jumrah Ula, Wustha, dan Aqabah dengan memperhatikan keselamatan.",
    "tujuan": [
      "Memahami ketentuan mabit",
      "Mampu melempar jumrah sesuai urutan",
      "Mengetahui nafar awal & nafar tsani"
    ],
    "materi": [
      "Mabit di Muzdalifah",
      "Mabit di Mina",
      "Urutan jumrah",
      "Keselamatan di jamarat"
    ],
    "durasi": "2 jam",
    "pemateri": "Tim pembimbing praktik",
    "tempat": "Area simulasi jamarat",
    "perlengkapan": [
      "Pakaian olahraga",
      "Topi",
      "Kantong kerikil"
    ]
  },
  "Ceramah Kesehatan Jemaah": {
    "deskripsiLengkap": "Tenaga medis memberikan materi menjaga stamina, pola makan, dan pencegahan heatstroke, serta pengelolaan obat bagi jemaah lansia dan dengan penyakit bawaan.",
    "tujuan": [
      "Mengenali risiko kesehatan selama ibadah haji",
      "Mampu menjaga hidrasi dan stamina",
      "Mengetahui pertolongan pertama heatstroke"
    ],
    "materi": [
      "Persiapan fisik",
      "Pola makan & hidrasi",
      "Heatstroke",
      "Obat pribadi & kartu kesehatan"
    ],
    "durasi": "90 menit",
    "pemateri": "dr. Rina Kusumawati (Puskesmas Haji)",
    "tempat": "Aula",
    "perlengkapan": [
      "Kartu kesehatan jemaah",
      "Daftar obat rutin"
    ]
  },
  "Adab & Akhlak di Tanah Suci": {
    "deskripsiLengkap": "Ceramah tentang menjaga niat, kesabaran, dan etika bergaul dengan jemaah dari berbagai negara agar ibadah tetap khusyuk dan mabrur.",
    "tujuan": [
      "Menjaga niat dan keikhlasan",
      "Bersikap sabar di tengah keramaian",
      "Menghormati budaya jemaah lain"
    ],
    "materi": [
      "Larangan rafats, fusuq, dan jidal",
      "Adab di masjid",
      "Etika antre & berbagi ruang"
    ],
    "durasi": "60 menit",
    "pemateri": "Ustdz. Hj. Siti Mardliyah, M.Pd.I.",
    "tempat": "Aula",
    "perlengkapan": [
      "Buku manasik",
      "Alat tulis"
    ]
  },
  "Simulasi Keberangkatan & Imigrasi": {
    "deskripsiLengkap": "Gladi alur keberangkatan dari asrama haji, pemeriksaan dokumen, penimbangan bagasi, boarding, hingga proses imigrasi di Jeddah atau Madinah.",
    "tujuan": [
      "Memahami alur embarkasi",
      "Menyiapkan dokumen dan bagasi",
      "Lancar saat proses imigrasi"
    ],
    "materi": [
      "Dokumen wajib",
      "Aturan bagasi",
      "Alur imigrasi Arab Saudi"
    ],
    "durasi": "Setengah hari",
    "pemateri": "Petugas KBIHU & mitra embarkasi",
    "tempat": "Asrama Haji Embarkasi",
    "perlengkapan": [
      "Fotokopi paspor",
      "Tas paspor",
      "Koper kabin"
    ]
  },
  "Ziarah Madinah & Arbain": {
    "deskripsiLengkap": "Pengenalan sejarah dan tata tertib ziarah di Madinah: Masjid Nabawi, Raudhah, makam Baqi', Masjid Quba, serta penjelasan tentang shalat arbain.",
    "tujuan": [
      "Mengenal tempat-tempat bersejarah di Madinah",
      "Memahami adab ziarah",
      "Mengatur waktu ibadah selama di Madinah"
    ],
    "materi": [
      "Masjid Nabawi & Raudhah",
      "Makam Baqi'",
      "Masjid Quba",
      "Shalat arbain"
    ],
    "durasi": "60 menit",
    "pemateri": "Ust. H. Ahmad Mudzakir, Lc.",
    "tempat": "Aula",
    "perlengkapan": [
      "Buku manasik",
      "Alat tulis"
    ]
  }
};

const DUMMY = {
  profil: {
    namaBalai: "KBIHU Aisyiyah",
    sejarah:
      "KBIHU Aisyiyah (Kelompok Bimbingan Ibadah Haji dan Umrah) didirikan pada tahun 2005 oleh Pimpinan Daerah Aisyiyah sebagai wujud kepedulian terhadap calon jemaah haji di daerah. Berawal dari pengajian manasik sederhana dengan 45 jemaah di serambi masjid, KBIHU Aisyiyah memperoleh izin operasional resmi dari Kementerian Agama pada tahun 2008. Sejak itu, KBIHU Aisyiyah terus berkembang dengan membangun miniatur Ka'bah, area simulasi sa'i, serta ruang kelas manasik. Hingga tahun 2026, KBIHU Aisyiyah telah membimbing lebih dari 4.800 jemaah haji dan 2.300 jemaah umrah, dengan didampingi 25 pembimbing bersertifikat.",
    visi: "Menjadi kelompok bimbingan ibadah haji dan umrah yang amanah, profesional, dan berkemajuan dalam mewujudkan jemaah yang mandiri, sehat, dan mabrur.",
    misi: [
      "Menyelenggarakan bimbingan manasik haji dan umrah yang sesuai tuntunan Al-Qur'an dan Sunnah.",
      "Memberikan pelayanan yang ramah, tertib, dan transparan kepada seluruh jemaah.",
      "Membina kesehatan fisik dan kesiapan mental jemaah sebelum keberangkatan.",
      "Mendampingi jemaah sebelum, selama, dan sesudah pelaksanaan ibadah di Tanah Suci.",
      "Membangun jejaring alumni untuk menjaga kemabruran dan kepedulian sosial.",
    ],
    alamat: "Jl. Melati No. 27, Kel. Sukamaju, Kec. Kota Baru, Kota Pekalongan, Jawa Tengah 51111",
    kontak: "Telp. (0285) 421-777 · WhatsApp 0819-1501-7687 · info@kbihu-aisyiyah.or.id",
    jamLayanan: "Senin–Jumat 08.00–15.00 WIB · Sabtu 08.00–12.00 WIB",
  },

  kegiatan: [
    { id: "keg-01", nama: "Pengantar Fikih Haji", kategori: "Teori", deskripsi: "Pengertian, syarat, rukun, wajib, dan sunnah haji beserta dalil-dalilnya." },
    { id: "keg-02", nama: "Tata Cara Ihram & Miqat", kategori: "Teori", deskripsi: "Niat ihram, batas miqat, larangan ihram, dan konsekuensi dam." },
    { id: "keg-03", nama: "Manasik Umrah Lengkap", kategori: "Teori", deskripsi: "Urutan ibadah umrah dari miqat hingga tahallul." },
    { id: "keg-04", nama: "Praktik Tawaf", kategori: "Praktik", deskripsi: "Simulasi tawaf tujuh putaran di miniatur Ka'bah lengkap dengan doa-doanya." },
    { id: "keg-05", nama: "Praktik Sa'i Shafa–Marwah", kategori: "Praktik", deskripsi: "Simulasi sa'i tujuh kali perjalanan di area replika bukit Shafa dan Marwah." },
    { id: "keg-06", nama: "Simulasi Wukuf di Arafah", kategori: "Praktik", deskripsi: "Gladi wukuf di tenda simulasi, dzikir, dan doa di hari Arafah." },
    { id: "keg-07", nama: "Praktik Mabit & Lempar Jumrah", kategori: "Praktik", deskripsi: "Simulasi mabit di Muzdalifah dan Mina serta lempar jumrah Ula, Wustha, dan Aqabah." },
    { id: "keg-08", nama: "Ceramah Kesehatan Jemaah", kategori: "Ceramah", deskripsi: "Menjaga stamina, pola makan, dan pencegahan heatstroke bersama dokter puskesmas haji." },
    { id: "keg-09", nama: "Adab & Akhlak di Tanah Suci", kategori: "Ceramah", deskripsi: "Etika bergaul dengan jemaah dari berbagai negara dan menjaga kesabaran." },
    { id: "keg-10", nama: "Simulasi Keberangkatan & Imigrasi", kategori: "Praktik", deskripsi: "Alur embarkasi, pemeriksaan dokumen, bagasi, hingga kedatangan di Jeddah/Madinah." },
    { id: "keg-11", nama: "Ziarah Madinah & Arbain", kategori: "Ceramah", deskripsi: "Sejarah Masjid Nabawi, Raudhah, makam Baqi', dan tata tertib ziarah." },
  ].map((k) => ({ ...k, ...(DETAIL_KEGIATAN[k.nama] || {}) })),

  jadwal: [
    { id: "jdw-01", tanggalMulai: "2026-09-12", tanggalSelesai: "2026-09-14", lokasi: "Aula Utama KBIHU Aisyiyah", kuota: 40, kuotaTerisi: 40, kegiatanIds: ["keg-01", "keg-02", "keg-08"], status: "Selesai" },
    { id: "jdw-02", tanggalMulai: "2026-11-07", tanggalSelesai: "2026-11-09", lokasi: "Masjid At-Taqwa, Kota Pekalongan", kuota: 50, kuotaTerisi: 47, kegiatanIds: ["keg-03", "keg-04", "keg-05"], status: "Selesai" },
    { id: "jdw-03", tanggalMulai: "2027-01-16", tanggalSelesai: "2027-01-18", lokasi: "Aula Utama KBIHU Aisyiyah", kuota: 40, kuotaTerisi: 31, kegiatanIds: ["keg-01", "keg-02", "keg-04", "keg-09"], status: "Dijadwalkan" },
    { id: "jdw-04", tanggalMulai: "2027-02-20", tanggalSelesai: "2027-02-22", lokasi: "Gedung Dakwah Aisyiyah", kuota: 35, kuotaTerisi: 35, kegiatanIds: ["keg-05", "keg-06", "keg-07"], status: "Dijadwalkan" },
    { id: "jdw-05", tanggalMulai: "2027-03-27", tanggalSelesai: "2027-03-29", lokasi: "Lapangan Simulasi KBIHU Aisyiyah", kuota: 60, kuotaTerisi: 18, kegiatanIds: ["keg-04", "keg-05", "keg-06", "keg-07"], status: "Dijadwalkan" },
    { id: "jdw-06", tanggalMulai: "2027-04-24", tanggalSelesai: "2027-04-25", lokasi: "Asrama Haji Embarkasi (kunjungan)", kuota: 45, kuotaTerisi: 6, kegiatanIds: ["keg-08", "keg-10", "keg-11"], status: "Dijadwalkan" },
  ],

  benefit: [
    { id: "ben-01", judul: "Sertifikat Manasik", deskripsi: "Sertifikat resmi bagi peserta yang mengikuti minimal 80% sesi bimbingan." },
    { id: "ben-02", judul: "Pembimbing Bersertifikat", deskripsi: "Dibimbing ustadz/ustadzah bersertifikat pembimbing manasik dari Kemenag." },
    { id: "ben-03", judul: "Fasilitas Simulasi Lengkap", deskripsi: "Miniatur Ka'bah, replika Shafa–Marwah, tenda Arafah, dan area jumrah." },
    { id: "ben-04", judul: "Pendampingan di Tanah Suci", deskripsi: "Pembimbing ikut mendampingi jemaah selama di Makkah dan Madinah." },
    { id: "ben-05", judul: "Pemeriksaan Kesehatan", deskripsi: "Cek kesehatan berkala dan konsultasi gratis bersama tim medis mitra." },
    { id: "ben-06", judul: "Buku Panduan & Perlengkapan", deskripsi: "Buku saku manasik, kain ihram/mukena, tas, dan ID card jemaah." },
    { id: "ben-07", judul: "Grup Komunikasi Jemaah", deskripsi: "Grup WhatsApp per kloter untuk informasi cepat sebelum dan selama keberangkatan." },
    { id: "ben-08", judul: "Pembinaan Alumni", deskripsi: "Pengajian rutin bulanan alumni untuk menjaga kemabruran." },
  ],

  // Password semua anggota dummy: Anggota123! (admin: Admin123!)
  anggota: [
    ["ang-admin", "0000000000", "Administrator Balai", "admin@balaihaji.go.id", "081200000000", "Admin123!", "ADMIN", "Aktif", "2025-01-02"],
    ["ang-demo", "1111111111", "Anggota Demo", "anggota@balaihaji.go.id", "081211111111", "Anggota123!", "ANGGOTA", "Aktif", "2025-01-02"],
    ["ang-03", "3326010101", "Siti Aminah", "siti.aminah@contoh.id", "081325110201", "Anggota123!", "ANGGOTA", "Aktif", "2026-03-14"],
    ["ang-04", "3326010102", "Ahmad Fauzi", "ahmad.fauzi@contoh.id", "081325110202", "Anggota123!", "ANGGOTA", "Aktif", "2026-04-02"],
    ["ang-05", "3326010103", "Nur Hidayah", "nur.hidayah@contoh.id", "085640110203", "Anggota123!", "ANGGOTA", "Aktif", "2026-05-21"],
    ["ang-06", "3326010104", "Muhammad Rizki", "m.rizki@contoh.id", "085640110204", "Anggota123!", "ANGGOTA", "Menunggu Verifikasi", "2026-11-28"],
    ["ang-07", "3326010105", "Fatimah Azzahra", "fatimah.az@contoh.id", "087731110205", "Anggota123!", "ANGGOTA", "Aktif", "2026-06-10"],
    ["ang-08", "3326010106", "Hasan Basri", "hasan.basri@contoh.id", "087731110206", "Anggota123!", "ANGGOTA", "Nonaktif", "2025-08-19"],
    ["ang-09", "3326010107", "Khadijah Rahmawati", "khadijah.r@contoh.id", "081390110207", "Anggota123!", "ANGGOTA", "Menunggu Verifikasi", "2026-12-01"],
    ["ang-10", "3326010108", "Abdul Rahman", "abdul.rahman@contoh.id", "081390110208", "Anggota123!", "ANGGOTA", "Ditolak", "2026-10-05"],
    ["ang-11", "3326010109", "Umi Kulsum", "umi.kulsum@contoh.id", "082225110209", "Anggota123!", "ANGGOTA", "Aktif", "2026-02-27"],
  ].map(([id, nik, namaLengkap, email, noHp, password, role, status, tgl]) => ({
    id, nik, namaLengkap, email, noHp, password, role, status, tanggalDaftar: `${tgl}T08:00:00.000Z`,
  })),

  pendaftaran: [
    ["daf-01", "ang-demo", "jdw-02", "Terkonfirmasi", "2026-10-20"],
    ["daf-02", "ang-demo", "jdw-03", "Terkonfirmasi", "2026-11-30"],
    ["daf-03", "ang-03", "jdw-01", "Terkonfirmasi", "2026-08-25"],
    ["daf-04", "ang-03", "jdw-03", "Terkonfirmasi", "2026-11-15"],
    ["daf-05", "ang-04", "jdw-02", "Terkonfirmasi", "2026-10-11"],
    ["daf-06", "ang-04", "jdw-04", "Menunggu Pembayaran", "2026-12-02"],
    ["daf-07", "ang-05", "jdw-03", "Terkonfirmasi", "2026-11-18"],
    ["daf-08", "ang-07", "jdw-05", "Terkonfirmasi", "2026-12-01"],
    ["daf-09", "ang-11", "jdw-01", "Terkonfirmasi", "2026-08-30"],
    ["daf-10", "ang-11", "jdw-06", "Menunggu Pembayaran", "2026-12-03"],
  ].map(([id, anggotaId, jadwalId, status, tgl]) => ({ id, anggotaId, jadwalId, status, tanggalDaftar: `${tgl}T09:00:00.000Z` })),

  galeri: [
    ["gal-1", "galeri-1.svg", "Praktik tawaf di miniatur Ka'bah"],
    ["gal-2", "galeri-2.svg", "Kelas teori fikih haji"],
    ["gal-3", "galeri-3.svg", "Simulasi lempar jumrah"],
    ["gal-4", "galeri-4.svg", "Simulasi keberangkatan & imigrasi"],
    ["gal-5", "galeri-5.svg", "Simulasi wukuf di tenda Arafah"],
    ["gal-6", "galeri-6.svg", "Praktik sa'i Shafa–Marwah"],
    ["gal-7", "galeri-7.svg", "Pemeriksaan kesehatan jemaah"],
    ["gal-8", "galeri-8.svg", "Pengajian rutin alumni"],
  ].map(([id, file, keterangan]) => ({ id, urlGambar: "frontend-html/assets/img/" + file, keterangan })),
};

function seedIfEmpty() {
  // Data lokal selalu disiapkan sebagai cadangan bila backend tidak aktif.
  // Bila versi data berubah, data dummy dimuat ulang.
  if (localStorage.getItem("haji_data_version") !== DATA_VERSION) {
    [DB_KEYS.PROFIL, DB_KEYS.KEGIATAN, DB_KEYS.JADWAL, DB_KEYS.BENEFIT, DB_KEYS.ANGGOTA,
      DB_KEYS.PENDAFTARAN, DB_KEYS.GALERI, DB_KEYS.SESSION].forEach((k) => localStorage.removeItem(k));
    localStorage.setItem("haji_data_version", DATA_VERSION);
  }
  const isi = (key, value) => { if (!localStorage.getItem(key)) dbSet(key, value); };
  isi(DB_KEYS.PROFIL, DUMMY.profil);
  isi(DB_KEYS.KEGIATAN, DUMMY.kegiatan);
  isi(DB_KEYS.JADWAL, DUMMY.jadwal);
  isi(DB_KEYS.BENEFIT, DUMMY.benefit);
  isi(DB_KEYS.ANGGOTA, DUMMY.anggota);
  isi(DB_KEYS.PENDAFTARAN, DUMMY.pendaftaran);
  isi(DB_KEYS.GALERI, DUMMY.galeri);
}

/* =========================================================
   MODUL 1: KEANGGOTAAN (register, login, session)
   ========================================================= */
async function daftarAnggota({ nik, namaLengkap, email, noHp, password }) {
  if (await isApi()) {
    return apiFetch("/auth/register", {
      method: "POST",
      body: JSON.stringify({ nik, namaLengkap, email, noHp, password }),
    });
  }

  // ---- mode local ----
  const anggotaList = dbGet(DB_KEYS.ANGGOTA, []);
  if (anggotaList.some((a) => a.email === email)) {
    throw new Error("Email sudah terdaftar. Silakan gunakan email lain atau masuk.");
  }
  if (anggotaList.some((a) => a.nik === nik)) {
    throw new Error("Nomor porsi sudah terdaftar sebelumnya.");
  }
  const anggotaBaru = {
    id: uid("ang"), nik, namaLengkap, email, noHp, password,
    status: "Menunggu Verifikasi", tanggalDaftar: new Date().toISOString(),
  };
  anggotaList.push(anggotaBaru);
  dbSet(DB_KEYS.ANGGOTA, anggotaList);
  return anggotaBaru;
}

async function loginAnggota(email, password) {
  if (await isApi()) {
    const hasil = await apiFetch("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    localStorage.setItem(DB_KEYS.TOKEN, hasil.accessToken);
    dbSet(DB_KEYS.SESSION, {
      id: hasil.profil.id,
      nama: hasil.profil.nama,
      email: hasil.profil.email,
      role: hasil.profil.role,
      mode: "api",
    });
    return hasil.profil;
  }

  // ---- mode local ----
  const anggotaList = dbGet(DB_KEYS.ANGGOTA, []);
  const anggota = anggotaList.find((a) => a.email === email && a.password === password);
  if (!anggota) throw new Error("Email atau password salah.");
  dbSet(DB_KEYS.SESSION, {
    id: anggota.id,
    nama: anggota.namaLengkap,
    email: anggota.email,
    role: anggota.role || "ANGGOTA",
    mode: "local",
  });
  return anggota;
}

function getSession() {
  const session = dbGet(DB_KEYS.SESSION, null);
  // Sesi dari mode lain (mis. login via API lalu backend mati) dianggap tidak berlaku
  const mode = sessionStorage.getItem(MODE_KEY);
  if (session && mode && session.mode && session.mode !== mode) return null;
  return session;
}
function logout() {
  localStorage.removeItem(DB_KEYS.SESSION);
  localStorage.removeItem(DB_KEYS.TOKEN);
}

// Detail lengkap anggota yang sedang login (dipakai di akun.html)
async function getAnggotaSaya() {
  const session = getSession();
  if (!session) return null;

  if (await isApi()) {
    const data = await apiFetch("/anggota/me");
    return adaptAnggotaFromApi(data);
  }

  // ---- mode local ----
  return dbGet(DB_KEYS.ANGGOTA, []).find((a) => a.id === session.id) || null;
}

/* =========================================================
   MODUL 2, 3, 4, 5: JADWAL, KEGIATAN, BENEFIT, PROFIL
   ========================================================= */
async function getJadwalList() {
  if (await isApi()) {
    const data = await apiFetch("/jadwal");
    return data.map(adaptJadwalFromApi);
  }
  return dbGet(DB_KEYS.JADWAL, []);
}

async function getKegiatanList() {
  if (await isApi()) {
    const data = await apiFetch("/kegiatan");
    return data.map(adaptKegiatanFromApi);
  }
  return dbGet(DB_KEYS.KEGIATAN, []);
}

// Detail satu kegiatan (dipakai di kegiatan-detail.html)
async function getKegiatanById(id) {
  if (await isApi()) {
    return adaptKegiatanFromApi(await apiFetch(`/kegiatan/${encodeURIComponent(id)}`));
  }
  const k = dbGet(DB_KEYS.KEGIATAN, []).find((x) => x.id === id);
  if (!k) throw new Error("Kegiatan tidak ditemukan.");
  return k;
}

async function getKategoriList() {
  if (await isApi()) return apiFetch("/kegiatan/kategori");
  const unik = [...new Set(["Teori", "Praktik", "Ceramah", ...dbGet(DB_KEYS.KEGIATAN, []).map((k) => k.kategori)])];
  return unik.map((nama) => ({ id: nama, namaKategori: nama }));
}

async function tambahKegiatan(data) {
  if (await isApi()) {
    return apiFetch("/kegiatan", { method: "POST", body: JSON.stringify(data) });
  }
  const kegiatan = { id: uid("keg"), nama: data.namaKegiatan, kategori: data.jenis, deskripsi: data.deskripsi };
  const semua = dbGet(DB_KEYS.KEGIATAN, []);
  semua.push(kegiatan);
  dbSet(DB_KEYS.KEGIATAN, semua);
  return kegiatan;
}

function validasiJadwal(data) {
  if (data.tanggalMulai && data.tanggalSelesai && new Date(data.tanggalSelesai) < new Date(data.tanggalMulai)) {
    throw new Error("Tanggal selesai tidak boleh sebelum tanggal mulai.");
  }
  if (data.kuota !== undefined && (!Number.isInteger(data.kuota) || data.kuota < 1)) {
    throw new Error("Kuota minimal 1 peserta.");
  }
}

async function tambahJadwal(data) {
  validasiJadwal(data);
  if (await isApi()) {
    return apiFetch("/jadwal", { method: "POST", body: JSON.stringify(data) });
  }
  const jadwal = { id: uid("jdw"), ...data, kuotaTerisi: 0, kegiatanIds: data.kegiatanIds || [], status: "Dijadwalkan" };
  const semua = dbGet(DB_KEYS.JADWAL, []);
  semua.push(jadwal);
  dbSet(DB_KEYS.JADWAL, semua);
  return jadwal;
}

/* ---------- Admin: ubah & hapus kegiatan ---------- */
async function ubahKegiatan(id, data) {
  if (await isApi()) {
    return apiFetch(`/kegiatan/${id}`, { method: "PATCH", body: JSON.stringify(data) });
  }
  const semua = dbGet(DB_KEYS.KEGIATAN, []);
  const k = semua.find((x) => x.id === id);
  if (!k) throw new Error("Kegiatan tidak ditemukan.");
  Object.assign(k, { nama: data.namaKegiatan, kategori: data.jenis, deskripsi: data.deskripsi });
  dbSet(DB_KEYS.KEGIATAN, semua);
  return k;
}

async function hapusKegiatan(id) {
  if (await isApi()) return apiFetch(`/kegiatan/${id}`, { method: "DELETE" });
  dbSet(DB_KEYS.KEGIATAN, dbGet(DB_KEYS.KEGIATAN, []).filter((k) => k.id !== id));
  // lepaskan kegiatan dari jadwal yang memakainya
  const jadwal = dbGet(DB_KEYS.JADWAL, []);
  jadwal.forEach((j) => { j.kegiatanIds = (j.kegiatanIds || []).filter((kid) => kid !== id); });
  dbSet(DB_KEYS.JADWAL, jadwal);
}

/* ---------- Admin: ubah & hapus jadwal ---------- */
async function ubahJadwal(id, data) {
  validasiJadwal(data);
  if (await isApi()) {
    return apiFetch(`/jadwal/${id}`, { method: "PATCH", body: JSON.stringify(data) });
  }
  const semua = dbGet(DB_KEYS.JADWAL, []);
  const j = semua.find((x) => x.id === id);
  if (!j) throw new Error("Jadwal tidak ditemukan.");
  if (data.kuota < j.kuotaTerisi) {
    throw new Error(`Kuota tidak boleh kurang dari peserta terdaftar (${j.kuotaTerisi}).`);
  }
  Object.assign(j, data);
  dbSet(DB_KEYS.JADWAL, semua);
  return j;
}

async function hapusJadwal(id) {
  if (await isApi()) return apiFetch(`/jadwal/${id}`, { method: "DELETE" });
  const adaPeserta = dbGet(DB_KEYS.PENDAFTARAN, []).some((p) => p.jadwalId === id);
  if (adaPeserta) throw new Error("Jadwal tidak bisa dihapus karena sudah ada peserta terdaftar.");
  dbSet(DB_KEYS.JADWAL, dbGet(DB_KEYS.JADWAL, []).filter((j) => j.id !== id));
}

/* ---------- Admin: daftar anggota & verifikasi status ---------- */
const STATUS_ANGGOTA = ["MENUNGGU_VERIFIKASI", "AKTIF", "DITOLAK", "NONAKTIF"];

async function getAnggotaList() {
  if (await isApi()) {
    const data = await apiFetch("/anggota");
    return data.map(adaptAnggotaFromApi);
  }
  return dbGet(DB_KEYS.ANGGOTA, []).map(({ password, ...aman }) => ({ role: "ANGGOTA", ...aman }));
}

async function ubahStatusAnggota(id, statusEnum) {
  if (!STATUS_ANGGOTA.includes(statusEnum)) throw new Error("Status tidak valid.");
  if (await isApi()) {
    return apiFetch(`/anggota/${id}/status`, { method: "PATCH", body: JSON.stringify({ status: statusEnum }) });
  }
  const semua = dbGet(DB_KEYS.ANGGOTA, []);
  const a = semua.find((x) => x.id === id);
  if (!a) throw new Error("Anggota tidak ditemukan.");
  a.status = mapStatusKeanggotaan(statusEnum);
  dbSet(DB_KEYS.ANGGOTA, semua);
  return a;
}

/* ---------- Galeri foto balai ---------- */
async function getGaleri() {
  if (await isApi()) {
    const profil = await apiFetch("/profil-balai");
    return profil.galeri || [];
  }
  return dbGet(DB_KEYS.GALERI, []);
}

async function tambahGaleri({ urlGambar, keterangan }) {
  if (!/^(https?:\/\/|frontend-html\/)/.test(urlGambar)) {
    throw new Error("URL gambar harus diawali http:// atau https://");
  }
  if (await isApi()) {
    const profil = await apiFetch("/profil-balai");
    return apiFetch(`/profil-balai/${profil.id}/galeri`, {
      method: "POST",
      body: JSON.stringify({ urlGambar, keterangan }),
    });
  }
  const semua = dbGet(DB_KEYS.GALERI, []);
  const foto = { id: uid("gal"), urlGambar, keterangan };
  semua.push(foto);
  dbSet(DB_KEYS.GALERI, semua);
  return foto;
}

async function hapusGaleri(id) {
  if (await isApi()) return apiFetch(`/profil-balai/galeri/${id}`, { method: "DELETE" });
  dbSet(DB_KEYS.GALERI, dbGet(DB_KEYS.GALERI, []).filter((g) => g.id !== id));
}

function getKegiatanByIds(semuaKegiatan, ids) {
  return semuaKegiatan.filter((k) => (ids || []).includes(k.id));
}

async function getBenefitList() {
  if (await isApi()) {
    const data = await apiFetch("/benefit");
    return data.map(adaptBenefitFromApi);
  }
  return dbGet(DB_KEYS.BENEFIT, []);
}

async function getProfil() {
  if (await isApi()) {
    const data = await apiFetch("/profil-balai");
    return adaptProfilFromApi(data);
  }
  return dbGet(DB_KEYS.PROFIL, {});
}

/* =========================================================
   PENDAFTARAN KE JADWAL (mengikuti Sequence Diagram 6.3 pada blueprint)
   ========================================================= */
async function daftarKeJadwal(jadwalId) {
  const session = getSession();
  if (!session) throw new Error("Silakan masuk (login) terlebih dahulu sebelum mendaftar kegiatan.");

  if (await isApi()) {
    return apiFetch("/pendaftaran", { method: "POST", body: JSON.stringify({ jadwalId }) });
  }

  // ---- mode local: validasi manual (di mode api, ini sudah divalidasi backend) ----
  const jadwalList = dbGet(DB_KEYS.JADWAL, []);
  const jadwal = jadwalList.find((j) => j.id === jadwalId);
  if (!jadwal) throw new Error("Jadwal tidak ditemukan.");
  if (jadwal.kuotaTerisi >= jadwal.kuota) throw new Error("Mohon maaf, kuota jadwal ini sudah penuh.");

  const pendaftaranList = dbGet(DB_KEYS.PENDAFTARAN, []);
  const sudahDaftar = pendaftaranList.some((p) => p.anggotaId === session.id && p.jadwalId === jadwalId);
  if (sudahDaftar) throw new Error("Anda sudah terdaftar pada jadwal ini.");

  const pendaftaranBaru = {
    id: uid("daf"), anggotaId: session.id, jadwalId,
    status: "Terkonfirmasi", tanggalDaftar: new Date().toISOString(),
  };
  pendaftaranList.push(pendaftaranBaru);
  dbSet(DB_KEYS.PENDAFTARAN, pendaftaranList);

  jadwal.kuotaTerisi += 1;
  dbSet(DB_KEYS.JADWAL, jadwalList);
  return pendaftaranBaru;
}

async function getPendaftaranSaya() {
  const session = getSession();
  if (!session) return [];

  if (await isApi()) {
    const data = await apiFetch("/pendaftaran/saya");
    return data.map((p) => ({
      id: p.id,
      jadwalId: p.jadwalId,
      status: mapStatusPendaftaran(p.status),
      tanggalDaftar: p.tanggalDaftar,
      jadwal: adaptJadwalFromApi(p.jadwal),
    }));
  }

  // ---- mode local ----
  const semua = dbGet(DB_KEYS.PENDAFTARAN, []);
  const jadwalList = dbGet(DB_KEYS.JADWAL, []);
  return semua
    .filter((p) => p.anggotaId === session.id)
    .map((p) => ({ ...p, jadwal: jadwalList.find((j) => j.id === p.jadwalId) }));
}

/* Siapkan data lokal (cadangan saat backend tidak aktif) */
seedIfEmpty();
