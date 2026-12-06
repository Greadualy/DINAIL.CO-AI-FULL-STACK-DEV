require('dotenv').config();
const { auth: firebaseAdminAuth } = require('../src/config/firebase');
const prisma = require('../src/config/prisma');

async function deleteTestUser(rawEmail) {
  const email = String(rawEmail || '').trim().toLowerCase();
  if (!email) {
    console.error('Penggunaan: node scripts/delete-test-user.js <email>');
    process.exit(1);
  }

  console.log(`Membersihkan akun test: ${email}...`);

  // 1. Hapus dari Firebase Authentication
  if (firebaseAdminAuth) {
    try {
      const fbUser = await firebaseAdminAuth.getUserByEmail(email);
      await firebaseAdminAuth.deleteUser(fbUser.uid);
      console.log(`[Firebase] User dihapus (UID: ${fbUser.uid})`);
    } catch (err) {
      if (err.code === 'auth/user-not-found') {
        console.log('[Firebase] User tidak ditemukan (sudah bersih).');
      } else {
        console.error('[Firebase] Gagal menghapus user:', err.message);
      }
    }
  } else {
    console.warn('[Firebase] Admin SDK tidak aktif, melewati penghapusan Firebase.');
  }

  // 2. Hapus dari database PostgreSQL Supabase (consultations ikut terhapus via Cascade)
  try {
    const result = await prisma.user.deleteMany({
      where: {
        email: { equals: email, mode: 'insensitive' },
      },
    });
    console.log(`[Database] ${result.count} baris user dihapus dari Supabase (beserta konsultasinya).`);
  } catch (err) {
    console.error('[Database] Gagal menghapus user:', err.message);
  } finally {
    await prisma.$disconnect();
  }

  console.log('Selesai.');
}

deleteTestUser(process.argv[2]);
