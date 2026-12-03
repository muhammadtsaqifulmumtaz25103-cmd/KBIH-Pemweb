import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateJadwalDto } from './dto/create-jadwal.dto';
import { UpdateJadwalDto } from './dto/update-jadwal.dto';

@Injectable()
export class JadwalService {
  constructor(private prisma: PrismaService) {}

  // Publik & Anggota: daftar jadwal kegiatan (Modul 2 pada blueprint)
  findAll() {
    return this.prisma.jadwalKegiatan.findMany({
      include: { kegiatan: true },
      orderBy: { tanggalMulai: 'asc' },
    });
  }

  async findOne(id: string) {
    const jadwal = await this.prisma.jadwalKegiatan.findUnique({
      where: { id },
      include: { kegiatan: true },
    });
    if (!jadwal) throw new NotFoundException('Jadwal tidak ditemukan');
    return jadwal;
  }

  // Admin: buat jadwal baru (UC8)
  create(dto: CreateJadwalDto) {
    if (new Date(dto.tanggalSelesai) < new Date(dto.tanggalMulai)) {
      throw new BadRequestException('Tanggal selesai tidak boleh sebelum tanggal mulai');
    }
    return this.prisma.jadwalKegiatan.create({
      data: {
        tanggalMulai: new Date(dto.tanggalMulai),
        tanggalSelesai: new Date(dto.tanggalSelesai),
        kuota: dto.kuota,
        lokasi: dto.lokasi,
        kegiatan: dto.kegiatanIds ? { connect: dto.kegiatanIds.map((id) => ({ id })) } : undefined,
      },
      include: { kegiatan: true },
    });
  }

  // Admin: ubah jadwal (UC8)
  async update(id: string, dto: UpdateJadwalDto) {
    const lama = await this.findOne(id);
    const mulai = dto.tanggalMulai ? new Date(dto.tanggalMulai) : lama.tanggalMulai;
    const selesai = dto.tanggalSelesai ? new Date(dto.tanggalSelesai) : lama.tanggalSelesai;
    if (selesai < mulai) {
      throw new BadRequestException('Tanggal selesai tidak boleh sebelum tanggal mulai');
    }
    if (dto.kuota !== undefined && dto.kuota < lama.kuotaTerisi) {
      throw new BadRequestException(`Kuota tidak boleh kurang dari peserta terdaftar (${lama.kuotaTerisi})`);
    }
    return this.prisma.jadwalKegiatan.update({
      where: { id },
      data: {
        tanggalMulai: mulai,
        tanggalSelesai: selesai,
        kuota: dto.kuota,
        lokasi: dto.lokasi,
        kegiatan: dto.kegiatanIds ? { set: dto.kegiatanIds.map((kid) => ({ id: kid })) } : undefined,
      },
      include: { kegiatan: true },
    });
  }

  // Admin: hapus jadwal — ditolak bila sudah ada peserta terdaftar
  async remove(id: string) {
    await this.findOne(id);
    const jumlahPeserta = await this.prisma.pendaftaran.count({ where: { jadwalId: id } });
    if (jumlahPeserta > 0) {
      throw new BadRequestException('Jadwal tidak bisa dihapus karena sudah ada peserta terdaftar');
    }
    return this.prisma.jadwalKegiatan.delete({ where: { id } });
  }

  // Dipakai PendaftaranService untuk cek & menambah kuota terisi
  async cekKetersediaan(jadwalId: string) {
    const jadwal = await this.findOne(jadwalId);
    if (jadwal.kuotaTerisi >= jadwal.kuota) {
      throw new BadRequestException('Kuota jadwal ini sudah penuh');
    }
    return jadwal;
  }

  async tambahKuotaTerisi(jadwalId: string) {
    return this.prisma.jadwalKegiatan.update({
      where: { id: jadwalId },
      data: { kuotaTerisi: { increment: 1 } },
    });
  }
}
