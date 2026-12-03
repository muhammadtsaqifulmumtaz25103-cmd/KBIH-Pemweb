// Seed data dummy: role, akun, profil, galeri, kegiatan, jadwal, benefit, pendaftaran.
// Sumber data: prisma/dummy-data.json (sama dengan data dummy di frontend).
// Semua data FIKTIF, hanya untuk demo.
import { PrismaClient, StatusKeanggotaan, StatusPendaftaran } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import data from './dummy-data.json';

const prisma = new PrismaClient();
const PROFIL_ID = 'seed-profil-utama';
const BIAYA_PELATIHAN = 500000;

const STATUS_ANGGOTA: Record<string, StatusKeanggotaan> = {
  Aktif: 'AKTIF',
  'Menunggu Verifikasi': 'MENUNGGU_VERIFIKASI',
  Ditolak: 'DITOLAK',
  Nonaktif: 'NONAKTIF',
};
const STATUS_DAFTAR: Record<string, StatusPendaftaran> = {
  Terkonfirmasi: 'TERKONFIRMASI',
  'Menunggu Pembayaran': 'MENUNGGU_PEMBAYARAN',
};

async function main() {
  // 1. Role
  const roleId: Record<string, string> = {};
  for (const nama of ['ADMIN', 'PEMBINA', 'ANGGOTA']) {
    const role = await prisma.role.upsert({ where: { nama }, update: {}, create: { nama } });
    roleId[nama] = role.id;
  }

  // 2. Anggota (password di-hash dengan bcrypt)
  for (const a of data.anggota) {
    await prisma.anggota.upsert({
      where: { email: a.email },
      update: {},
      create: {
        id: a.id,
        nik: a.nik,
        namaLengkap: a.namaLengkap,
        email: a.email,
        noHp: a.noHp,
        passwordHash: await bcrypt.hash(a.password, 10),
        roleId: roleId[a.role],
        statusKeanggotaan: STATUS_ANGGOTA[a.status],
        createdAt: new Date(a.tanggalDaftar),
      },
    });
  }

  // 3. Profil balai + galeri + benefit
  const p = data.profil;
  const visiMisi = `Visi: ${p.visi}\nMisi:\n${p.misi.map((m, i) => `${i + 1}. ${m}`).join('\n')}`;
  await prisma.balaiProfil.upsert({
    where: { id: PROFIL_ID },
    update: {},
    create: { id: PROFIL_ID, namaBalai: p.namaBalai, sejarah: p.sejarah, visiMisi, alamat: p.alamat, kontak: p.kontak },
  });
  for (const g of data.galeri) {
    await prisma.galeri.upsert({ where: { id: g.id }, update: {}, create: { ...g, balaiId: PROFIL_ID } });
  }
  for (const b of data.benefit) {
    await prisma.benefit.upsert({
      where: { id: b.id },
      update: {},
      create: { id: b.id, judulBenefit: b.judul, deskripsi: b.deskripsi, balaiId: PROFIL_ID },
    });
  }

  // 4. Kategori + kegiatan
  const kategoriId: Record<string, string> = {};
  for (const namaKategori of ['Teori', 'Praktik', 'Ceramah']) {
    const ada = await prisma.kategoriKegiatan.findFirst({ where: { namaKategori } });
    kategoriId[namaKategori] = ada ? ada.id : (await prisma.kategoriKegiatan.create({ data: { namaKategori } })).id;
  }
  for (const k of data.kegiatan) {
    await prisma.kegiatan.upsert({
      where: { id: k.id },
      update: {},
      create: { id: k.id, namaKegiatan: k.nama, deskripsi: k.deskripsi, jenis: k.kategori, kategoriId: kategoriId[k.kategori] },
    });
  }

  // 5. Jadwal
  for (const j of data.jadwal) {
    await prisma.jadwalKegiatan.upsert({
      where: { id: j.id },
      update: {},
      create: {
        id: j.id,
        tanggalMulai: new Date(j.tanggalMulai),
        tanggalSelesai: new Date(j.tanggalSelesai),
        lokasi: j.lokasi,
        kuota: j.kuota,
        kuotaTerisi: j.kuotaTerisi,
        status: j.status === 'Selesai' ? 'SELESAI' : 'DIJADWALKAN',
        kegiatan: { connect: j.kegiatanIds.map((id) => ({ id })) },
      },
    });
  }

  // 6. Pendaftaran + pembayaran
  for (const d of data.pendaftaran) {
    const status = STATUS_DAFTAR[d.status];
    await prisma.pendaftaran.upsert({
      where: { id: d.id },
      update: {},
      create: {
        id: d.id,
        anggotaId: d.anggotaId,
        jadwalId: d.jadwalId,
        status,
        tanggalDaftar: new Date(d.tanggalDaftar),
        pembayaran: {
          create: {
            jumlah: BIAYA_PELATIHAN,
            statusBayar: status === 'TERKONFIRMASI' ? 'PAID' : 'PENDING',
            metode: status === 'TERKONFIRMASI' ? 'Transfer Bank' : null,
            tanggalBayar: status === 'TERKONFIRMASI' ? new Date(d.tanggalDaftar) : null,
          },
        },
      },
    });
  }

  console.log(`Seed selesai: ${data.anggota.length} anggota, ${data.kegiatan.length} kegiatan, ` +
    `${data.jadwal.length} jadwal, ${data.benefit.length} benefit, ${data.galeri.length} foto, ` +
    `${data.pendaftaran.length} pendaftaran.`);
  console.log('Admin: admin@balaihaji.go.id / Admin123!  ·  Anggota: anggota@balaihaji.go.id / Anggota123!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
