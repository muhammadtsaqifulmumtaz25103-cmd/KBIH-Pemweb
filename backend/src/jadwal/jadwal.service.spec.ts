import { BadRequestException, NotFoundException } from '@nestjs/common';
import { JadwalService } from './jadwal.service';

describe('JadwalService', () => {
  let service: JadwalService;
  let prisma: any;

  const jadwalContoh = {
    id: 'jdw-1',
    tanggalMulai: new Date('2027-01-10'),
    tanggalSelesai: new Date('2027-01-12'),
    kuota: 10,
    kuotaTerisi: 4,
    lokasi: 'Aula',
    kegiatan: [],
  };

  beforeEach(() => {
    prisma = {
      jadwalKegiatan: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn((args) => ({ id: 'baru', ...args.data })),
        update: jest.fn((args) => ({ id: args.where.id, ...args.data })),
        delete: jest.fn((args) => ({ id: args.where.id })),
      },
      pendaftaran: { count: jest.fn() },
    };
    service = new JadwalService(prisma);
  });

  describe('create', () => {
    it('menolak tanggal selesai sebelum tanggal mulai', () => {
      expect(() =>
        service.create({ tanggalMulai: '2027-02-10', tanggalSelesai: '2027-02-01', kuota: 5, lokasi: 'Aula' }),
      ).toThrow(BadRequestException);
      expect(prisma.jadwalKegiatan.create).not.toHaveBeenCalled();
    });

    it('membuat jadwal dan menghubungkan kegiatan', async () => {
      await service.create({
        tanggalMulai: '2027-02-01',
        tanggalSelesai: '2027-02-03',
        kuota: 20,
        lokasi: 'Aula',
        kegiatanIds: ['k1', 'k2'],
      });
      const data = prisma.jadwalKegiatan.create.mock.calls[0][0].data;
      expect(data.kuota).toBe(20);
      expect(data.kegiatan).toEqual({ connect: [{ id: 'k1' }, { id: 'k2' }] });
    });
  });

  describe('findOne', () => {
    it('melempar NotFound bila jadwal tidak ada', async () => {
      prisma.jadwalKegiatan.findUnique.mockResolvedValue(null);
      await expect(service.findOne('x')).rejects.toThrow(NotFoundException);
    });
  });

  describe('cekKetersediaan', () => {
    it('lolos bila kuota masih tersedia', async () => {
      prisma.jadwalKegiatan.findUnique.mockResolvedValue(jadwalContoh);
      await expect(service.cekKetersediaan('jdw-1')).resolves.toEqual(jadwalContoh);
    });

    it('menolak bila kuota penuh', async () => {
      prisma.jadwalKegiatan.findUnique.mockResolvedValue({ ...jadwalContoh, kuotaTerisi: 10 });
      await expect(service.cekKetersediaan('jdw-1')).rejects.toThrow('Kuota jadwal ini sudah penuh');
    });
  });

  describe('update', () => {
    it('menolak kuota baru di bawah jumlah peserta terdaftar', async () => {
      prisma.jadwalKegiatan.findUnique.mockResolvedValue(jadwalContoh);
      await expect(service.update('jdw-1', { kuota: 3 })).rejects.toThrow(BadRequestException);
      expect(prisma.jadwalKegiatan.update).not.toHaveBeenCalled();
    });

    it('mengganti daftar kegiatan dengan set', async () => {
      prisma.jadwalKegiatan.findUnique.mockResolvedValue(jadwalContoh);
      await service.update('jdw-1', { kuota: 15, kegiatanIds: ['k9'] });
      const data = prisma.jadwalKegiatan.update.mock.calls[0][0].data;
      expect(data.kuota).toBe(15);
      expect(data.kegiatan).toEqual({ set: [{ id: 'k9' }] });
    });
  });

  describe('remove', () => {
    it('menolak hapus bila sudah ada peserta', async () => {
      prisma.jadwalKegiatan.findUnique.mockResolvedValue(jadwalContoh);
      prisma.pendaftaran.count.mockResolvedValue(2);
      await expect(service.remove('jdw-1')).rejects.toThrow(BadRequestException);
      expect(prisma.jadwalKegiatan.delete).not.toHaveBeenCalled();
    });

    it('menghapus bila belum ada peserta', async () => {
      prisma.jadwalKegiatan.findUnique.mockResolvedValue(jadwalContoh);
      prisma.pendaftaran.count.mockResolvedValue(0);
      await service.remove('jdw-1');
      expect(prisma.jadwalKegiatan.delete).toHaveBeenCalledWith({ where: { id: 'jdw-1' } });
    });
  });
});
