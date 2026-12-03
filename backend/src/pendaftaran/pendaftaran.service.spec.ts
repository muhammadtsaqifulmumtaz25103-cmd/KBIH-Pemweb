import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PendaftaranService } from './pendaftaran.service';

describe('PendaftaranService', () => {
  let service: PendaftaranService;
  let prisma: any;
  let jadwalService: any;

  beforeEach(() => {
    prisma = {
      anggota: { findUnique: jest.fn() },
      pendaftaran: {
        findUnique: jest.fn(),
        create: jest.fn().mockResolvedValue({ id: 'daf-1', status: 'MENUNGGU_PEMBAYARAN', jadwalId: 'jdw-1' }),
        update: jest.fn().mockResolvedValue({ id: 'daf-1', status: 'TERKONFIRMASI', jadwalId: 'jdw-1' }),
      },
      pembayaran: { create: jest.fn().mockResolvedValue({ id: 'bayar-1', jumlah: 500000 }) },
    };
    jadwalService = {
      cekKetersediaan: jest.fn().mockResolvedValue({}),
      tambahKuotaTerisi: jest.fn(),
    };
    service = new PendaftaranService(prisma, jadwalService);
  });

  it('menolak anggota yang tidak ditemukan', async () => {
    prisma.anggota.findUnique.mockResolvedValue(null);
    await expect(service.create('x', { jadwalId: 'jdw-1' })).rejects.toThrow(NotFoundException);
  });

  it('menolak anggota yang belum aktif', async () => {
    prisma.anggota.findUnique.mockResolvedValue({ id: 'a', statusKeanggotaan: 'MENUNGGU_VERIFIKASI' });
    await expect(service.create('a', { jadwalId: 'jdw-1' })).rejects.toThrow(BadRequestException);
    expect(jadwalService.cekKetersediaan).not.toHaveBeenCalled();
  });

  it('menolak pendaftaran ganda ke jadwal yang sama', async () => {
    prisma.anggota.findUnique.mockResolvedValue({ id: 'a', statusKeanggotaan: 'AKTIF' });
    prisma.pendaftaran.findUnique.mockResolvedValue({ id: 'lama' });
    await expect(service.create('a', { jadwalId: 'jdw-1' })).rejects.toThrow('sudah terdaftar');
  });

  it('membuat pendaftaran beserta tagihan pembayaran', async () => {
    prisma.anggota.findUnique.mockResolvedValue({ id: 'a', statusKeanggotaan: 'AKTIF' });
    prisma.pendaftaran.findUnique.mockResolvedValue(null);

    const hasil = await service.create('a', { jadwalId: 'jdw-1' });

    expect(jadwalService.cekKetersediaan).toHaveBeenCalledWith('jdw-1');
    expect(prisma.pembayaran.create).toHaveBeenCalled();
    expect(hasil).toMatchObject({ pendaftaranId: 'daf-1', pembayaranId: 'bayar-1', status: 'MENUNGGU_PEMBAYARAN' });
  });

  it('menambah kuota terisi setelah pembayaran dikonfirmasi', async () => {
    await service.konfirmasiSetelahBayar('daf-1');
    expect(jadwalService.tambahKuotaTerisi).toHaveBeenCalledWith('jdw-1');
  });
});
