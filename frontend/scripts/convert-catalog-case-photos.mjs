/**
 * Konversi foto desain baru (.jpg/.jpeg) per Tier menjadi .webp
 * ke folder `public/images/catalog/<tier>/dicase/`.
 *
 * - sharp: quality 85, lebar maks 1200px (withoutEnlargement)
 * - File .jpg asli di folder sumber TIDAK dihapus.
 * - Nama output: `case-<nomor-sumber>.webp` (contoh: 26.jpg -> case-26.webp)
 *   sehingga tidak bentrok dengan foto box lama (`<tier>-N.webp`).
 *
 * Jalankan dari folder `frontend`:  node scripts/convert-catalog-case-photos.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const FRONTEND_DIR = path.resolve(__dirname, '..');
const SOURCE_ROOT = path.resolve(FRONTEND_DIR, '..', 'assets', 'Semua Tier');
const TARGET_ROOT = path.join(FRONTEND_DIR, 'public', 'images', 'catalog');

const TIERS = [
  { source: 'Basic', target: 'basic' },
  { source: 'Classic', target: 'classic' },
  { source: 'Luxury', target: 'luxury' },
  { source: 'Prestige', target: 'prestige' },
];

async function run() {
  let total = 0;
  for (const tier of TIERS) {
    const srcDir = path.join(SOURCE_ROOT, tier.source);
    const outDir = path.join(TARGET_ROOT, tier.target, 'dicase');
    fs.mkdirSync(outDir, { recursive: true });

    const files = fs
      .readdirSync(srcDir)
      .filter((f) => /\.(jpe?g)$/i.test(f))
      .sort((a, b) => parseInt(a, 10) - parseInt(b, 10));

    for (const file of files) {
      const baseNumber = path.parse(file).name;
      const outName = `case-${baseNumber}.webp`;
      const outPath = path.join(outDir, outName);

      if (fs.existsSync(outPath)) {
        throw new Error(`Nama file bentrok, dibatalkan: ${outPath}`);
      }

      await sharp(path.join(srcDir, file))
        .rotate()
        .resize({ width: 1200, withoutEnlargement: true })
        .webp({ quality: 85 })
        .toFile(outPath);

      total += 1;
    }
    console.log(`${tier.source}: ${files.length} file -> ${path.relative(FRONTEND_DIR, outDir)}`);
  }
  console.log(`Selesai: ${total} file dikonversi.`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
