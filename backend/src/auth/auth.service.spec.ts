import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: any;
  let jwt: JwtService;

  const dtoDaftar = {
    nik: '3201000000000001',
    namaLengkap: 'Ahmad Fauzi',
    email: 'ahmad@contoh.id',
    noHp: '081234567890',
    password: 'Rahasia123!',
  };

  beforeEach(() => {
    process.env.JWT_SECRET = 'secret-uji';
    process.env.JWT_REFRESH_SECRET = 'refresh-uji';
    prisma = {
      anggota: { findFirst: jest.fn(), findUnique: jest.fn(), create: jest.fn() },
      role: { findUnique: jest.fn() },
    };
    jwt = new JwtService({});
    service = new AuthService(prisma, jwt);
  });

  describe('register', () => {
    it('menolak email / NIK yang sudah terdaftar', async () => {
      prisma.anggota.findFirst.mockResolvedValue({ id: 'lama' });
      await expect(service.register(dtoDaftar)).rejects.toThrow(ConflictException);
    });

    it('menyimpan password dalam bentuk hash, bukan teks asli', async () => {
      prisma.anggota.findFirst.mockResolvedValue(null);
      prisma.role.findUnique.mockResolvedValue({ id: 'role-anggota', nama: 'ANGGOTA' });
      prisma.anggota.create.mockResolvedValue({ id: 'baru' });

      const hasil = await service.register(dtoDaftar);

      const data = prisma.anggota.create.mock.calls[0][0].data;
      expect(data.passwordHash).not.toBe(dtoDaftar.password);
      expect(await bcrypt.compare(dtoDaftar.password, data.passwordHash)).toBe(true);
      expect(data.statusKeanggotaan).toBe('MENUNGGU_VERIFIKASI');
      expect(hasil.anggotaId).toBe('baru');
    });
  });

  describe('login', () => {
    const akun = async () => ({
      id: 'ang-1',
      email: dtoDaftar.email,
      namaLengkap: dtoDaftar.namaLengkap,
      passwordHash: await bcrypt.hash(dtoDaftar.password, 4),
      statusKeanggotaan: 'AKTIF',
      role: { nama: 'ANGGOTA' },
    });

    it('menolak email yang tidak terdaftar', async () => {
      prisma.anggota.findUnique.mockResolvedValue(null);
      await expect(service.login({ email: 'x@x.id', password: 'apa saja' })).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('menolak password salah', async () => {
      prisma.anggota.findUnique.mockResolvedValue(await akun());
      await expect(service.login({ email: dtoDaftar.email, password: 'salah' })).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('mengembalikan token JWT berisi role saat login berhasil', async () => {
      prisma.anggota.findUnique.mockResolvedValue(await akun());
      const hasil = await service.login({ email: dtoDaftar.email, password: dtoDaftar.password });
      const payload = jwt.verify(hasil.accessToken, { secret: 'secret-uji' });
      expect(payload.sub).toBe('ang-1');
      expect(payload.role).toBe('ANGGOTA');
      expect(hasil.profil.role).toBe('ANGGOTA');
    });
  });
});
