export type MainCategory = 'Semua' | 'Basic' | 'Classic' | 'Luxury' | 'Prestige';
export type CatalogDisplayType = 'hand' | 'case';
export type CatalogSortPriority = 1 | 2 | 3;

export interface CatalogDesignItem {
  id: string;
  name: string;
  category: Exclude<MainCategory, 'Semua'>;
  priceRange: string;
  recommendedShape: string;
  description: string;
  img: string;
  /** Klasifikasi tampilan foto: pose jari tangan ('hand') atau kotak mika ('case') */
  displayType: CatalogDisplayType;
  /** Prioritas urutan: 1 = hand bersih, 2 = hand berproperti, 3 = case mika */
  sortPriority: CatalogSortPriority;
  /** true = 86 foto studio terbaru (selalu tampil paling awal di katalog) */
  isNewCollection: boolean;
  /** Posisi fokus crop object-position (default 'center') */
  imagePosition?: string;
  /** Skala zoom fokus bawaan (default 1) */
  imageScale?: number;
  /** Penyesuaian CSS filter opsional (contoh: kecerahan/kontras) */
  imageFilter?: string;
}

interface RawCatalogDesignItem {
  id: string;
  name: string;
  category: Exclude<MainCategory, 'Semua'>;
  priceRange: string;
  recommendedShape: string;
  description: string;
  img: string;
  imagePosition?: string;
  imageScale?: number;
  imageFilter?: string;
}

/**
 * Klasifikasi tampilan foto mengikuti struktur folder:
 * - `/images/catalog/<tier>/dicase/`   -> foto kuku di dalam kotak akrilik ('case')
 * - `/images/catalog/<tier>/ditangan/` -> foto kuku dipakai di jari ('hand')
 */
function isCaseImagePath(imgPath: string): boolean {
  return imgPath.includes('/dicase/');
}

/** Rentang harga standar per Tier (selaras halaman Price List dinail.co) */
const TIER_STANDARD_PRICE: Record<Exclude<MainCategory, 'Semua'>, string> = {
  Basic: 'Rp59.999 – Rp110.160',
  Classic: 'Rp69.999 – Rp134.900',
  Luxury: 'Rp89.999 – Rp184.690',
  Prestige: 'Rp100.999 – Rp324.470',
};

/** 24 foto pose jari bersih ('hand' — Prioritas 1) */
const HAND_PRIORITY_1_FILES = new Set<string>([
  'basic-1.webp',
  'basic-4.webp',
  'basic-5.webp',
  'basic-6.webp',
  'classic-1.webp',
  'classic-3.webp',
  'classic-4.webp',
  'classic-8.webp',
  'classic-10.webp',
  'classic-11.webp',
  'classic-12.webp',
  'classic-13.webp',
  'luxury-3.webp',
  'luxury-4.webp',
  'luxury-5.webp',
  'luxury-6.webp',
  'luxury-12.webp',
  'luxury-13.webp',
  'luxury-14.webp',
  'luxury-15.webp',
  'luxury-16.webp',
  'luxury-17.webp',
  'prestige-7.webp',
  'prestige-8.webp',
]);

/** 7 foto pose jari berproperti ('hand' — Prioritas 2) */
const HAND_PRIORITY_2_FILES = new Set<string>([
  'basic-3.webp',
  'classic-2.webp',
  'luxury-1.webp',
  'luxury-2.webp',
  'prestige-1.webp',
  'prestige-2.webp',
  'prestige-5.webp',
]);

/** Smart Focal Crop & visual tuning khusus agar proporsi kuku dan pencahayaan seragam */
export const SMART_FOCAL_CROPS: Record<
  string,
  { objectPosition: string; scale: number; filter?: string }
> = {
  'basic-3.webp': { objectPosition: '35% 82%', scale: 1.38 },
  'classic-2.webp': { objectPosition: '42% 58%', scale: 1.36 },
  'classic-3.webp': { objectPosition: '58% 46%', scale: 1.72 },
  'classic-4.webp': {
    objectPosition: '60% 48%',
    scale: 1.16,
    filter: 'brightness(1.15) contrast(1.03)',
  },
  'classic-8.webp': { objectPosition: '50% 78%', scale: 1.26 },
  'luxury-1.webp': { objectPosition: '52% 30%', scale: 1.34 },
  'luxury-2.webp': { objectPosition: '45% 30%', scale: 1.34 },
  'prestige-1.webp': { objectPosition: '48% 40%', scale: 1.28 },
  'prestige-2.webp': { objectPosition: '50% 35%', scale: 1.28 },
  'prestige-5.webp': { objectPosition: '48% 58%', scale: 1.24 },
};

function getFileName(imgPath: string): string {
  const parts = imgPath.split('/');
  return parts[parts.length - 1] || imgPath;
}

export const MAIN_CATEGORIES: MainCategory[] = [
  'Semua',
  'Basic',
  'Classic',
  'Luxury',
  'Prestige',
];

const RAW_CATALOG_DESIGNS: RawCatalogDesignItem[] = [
  // ── BASIC TIER (6 Desain) ────────────────────────────────────────────────────
  {
    id: 'basic-1',
    name: 'Burgundy Forest Duo',
    category: 'Basic',
    priceRange: 'Rp64.999 – Rp85.000',
    recommendedShape: 'Almond - Medium',
    description:
      'Perpaduan warna burgundy maroon dan hijau zaitun solid dengan top coat kaca ultra-glossy yang elegan dan tegas.',
    img: '/images/catalog/basic/ditangan/basic-1.webp',
    imagePosition: '50% 38%',
  },
  {
    id: 'basic-2',
    name: 'Cerulean Ocean Gloss',
    category: 'Basic',
    priceRange: 'Rp59.999 – Rp79.000',
    recommendedShape: 'Almond - Medium',
    description:
      'Warna biru cerah bergaya ocean gloss dengan sapuan efek halus yang segar dan ringan untuk pemakaian harian.',
    img: '/images/catalog/basic/dicase/basic-2.webp',
    imagePosition: '50% 52%',
  },
  {
    id: 'basic-3',
    name: 'Obsidian Silver Duo',
    category: 'Basic',
    priceRange: 'Rp75.000 – Rp95.000',
    recommendedShape: 'Almond - Short',
    description:
      'Kontras monokrom hitam pekat dan silver metalik berkilau bersih untuk gaya modern yang minimalis namun edgy.',
    img: '/images/catalog/basic/ditangan/basic-3.webp',
    imagePosition: '50% 72%',
  },
  {
    id: 'basic-4',
    name: 'Peach Blush Ombre',
    category: 'Basic',
    priceRange: 'Rp69.999 – Rp89.000',
    recommendedShape: 'Almond - Medium',
    description:
      'Gradasi peach blush transparan yang lembut dan natural, memberikan kesan jari lebih jenjang dan rapi.',
    img: '/images/catalog/basic/ditangan/basic-4.webp',
    imagePosition: '50% 36%',
  },
  {
    id: 'basic-5',
    name: 'Creamy Rose Nude',
    category: 'Basic',
    priceRange: 'Rp59.999 – Rp75.000',
    recommendedShape: 'Almond - Short',
    description:
      'Warna nude pink lembut bergaya clean girl dengan kilap gel halus yang timeless untuk segala suasana.',
    img: '/images/catalog/basic/ditangan/basic-5.webp',
  },
  {
    id: 'basic-6',
    name: 'Soft Pearl Cat Eye',
    category: 'Basic',
    priceRange: 'Rp85.000 – Rp110.160',
    recommendedShape: 'Almond - Short',
    description:
      'Efek velvet cat eye bernuansa pink mutiara yang manis, ringan dipakai, dan berkilau lembut mengikuti cahaya.',
    img: '/images/catalog/basic/ditangan/basic-6.webp',
    imagePosition: '50% 68%',
  },

  // ── CLASSIC TIER (13 Desain) ─────────────────────────────────────────────────
  {
    id: 'classic-1',
    name: 'Liquid Silver Chrome Swirl',
    category: 'Classic',
    priceRange: 'Rp99.000 – Rp124.000',
    recommendedShape: 'Almond - Medium',
    description:
      'Aksen ukiran liquid chrome perak bergaya modern di atas dasar sheer blush yang bersih dan berkarakter.',
    img: '/images/catalog/classic/ditangan/classic-1.webp',
  },
  {
    id: 'classic-2',
    name: 'Milky Pink Glazed',
    category: 'Classic',
    priceRange: 'Rp69.999 – Rp89.000',
    recommendedShape: 'Almond - Medium',
    description:
      'Warna pink susu dengan lapisan kilap glazed pearl halus untuk tampilan feminin, bersih, dan elegan.',
    img: '/images/catalog/classic/ditangan/classic-2.webp',
  },
  {
    id: 'classic-3',
    name: 'Misty Denim Wave',
    category: 'Classic',
    priceRange: 'Rp85.000 – Rp109.000',
    recommendedShape: 'Almond - Short',
    description:
      'Paduan warna biru denim lembut dengan garis gelombang chrome tipis yang memberi sentuhan artistik minimalis.',
    img: '/images/catalog/classic/ditangan/classic-3.webp',
    imagePosition: '50% 42%',
  },
  {
    id: 'classic-4',
    name: 'Champagne Cat Eye Floral',
    category: 'Classic',
    priceRange: 'Rp105.000 – Rp129.000',
    recommendedShape: 'Almond - Medium',
    description:
      'Kilau champagne velvet cat eye yang mewah dipadukan aksen bunga emas mini dan mutiara halus bergaya timeless.',
    img: '/images/catalog/classic/ditangan/classic-4.webp',
    imagePosition: '50% 42%',
  },
  {
    id: 'classic-5',
    name: 'Pastel Aura Line Art',
    category: 'Classic',
    priceRange: 'Rp95.000 – Rp119.000',
    recommendedShape: 'Almond - Medium',
    description:
      'Gradasi pastel biru langit, lavender, peach, dan kuning hangat dihiasi ilustrasi garis putih halus yang ceria.',
    img: '/images/catalog/classic/dicase/classic-5.webp',
    imagePosition: '50% 58%',
  },
  {
    id: 'classic-6',
    name: 'Cobalt Flame Graphic',
    category: 'Classic',
    priceRange: 'Rp115.000 – Rp134.900',
    recommendedShape: 'Almond - Medium',
    description:
      'Desain grafis api biru kobalt dan hitam pekat berpadu detail ilustrasi tangan tegas untuk konser maupun streetwear.',
    img: '/images/catalog/classic/dicase/classic-6.webp',
    imagePosition: '50% 58%',
  },
  {
    id: 'classic-7',
    name: 'Crimson Punk Doodle',
    category: 'Classic',
    priceRange: 'Rp115.000 – Rp134.900',
    recommendedShape: 'Almond - Medium',
    description:
      'Kontras merah berry dan hitam dengan ilustrasi hati, garis ekspresif, serta tipografi kustom penuh karakter.',
    img: '/images/catalog/classic/dicase/classic-7.webp',
    imagePosition: '50% 58%',
  },
  {
    id: 'classic-8',
    name: 'Coral Jelly Starlight',
    category: 'Classic',
    priceRange: 'Rp79.000 – Rp99.000',
    recommendedShape: 'Oval - Short',
    description:
      'Dasar jelly coral merona dengan taburan kilau bintang halus yang manis, ringan, dan cocok untuk pemakaian harian.',
    img: '/images/catalog/classic/ditangan/classic-8.webp',
    imagePosition: '50% 62%',
  },
  {
    id: 'classic-9',
    name: 'Espresso Starburst Aura',
    category: 'Classic',
    priceRange: 'Rp99.000 – Rp124.000',
    recommendedShape: 'Almond - Medium',
    description:
      'Gradasi cokelat espresso dan karamel hangat dengan aksen bintang emas berkilau yang elegan dan earthy.',
    img: '/images/catalog/classic/dicase/classic-9.webp',
  },
  {
    id: 'classic-10',
    name: 'Leopard French Tips',
    category: 'Classic',
    priceRange: 'Rp95.000 – Rp119.000',
    recommendedShape: 'Almond - Short',
    description:
      'French tips bermotif leopard amber di atas dasar pink susu dengan aksen garis hati tipis yang chic dan playful.',
    img: '/images/catalog/classic/ditangan/classic-10.webp',
    imagePosition: '55% 45%',
  },
  {
    id: 'classic-11',
    name: 'Classic White French Gel',
    category: 'Classic',
    priceRange: 'Rp85.000 – Rp109.000',
    recommendedShape: 'Almond - Medium',
    description:
      'French tip putih bersih nan klasik dipercantik aksen tekstur gel transparan 3D lembut pada jari manis.',
    img: '/images/catalog/classic/ditangan/classic-11.webp',
    imagePosition: '50% 28%',
  },
  {
    id: 'classic-12',
    name: 'Gunmetal Chrome Cat Eye',
    category: 'Classic',
    priceRange: 'Rp109.000 – Rp134.900',
    recommendedShape: 'Almond - Short',
    description:
      'Efek cat eye abu-abu metalik pekat dengan bingkai garis silver chrome presisi untuk kesan modern dan sleek.',
    img: '/images/catalog/classic/ditangan/classic-12.webp',
    imagePosition: '55% 42%',
  },
  {
    id: 'classic-13',
    name: 'Twilight Blue Marble',
    category: 'Classic',
    priceRange: 'Rp95.000 – Rp119.000',
    recommendedShape: 'Almond - Medium',
    description:
      'Motif marble biru senja yang lembut berpadu kuku aksen glitter perak berkilau untuk gaya anggun dan tenang.',
    img: '/images/catalog/classic/ditangan/classic-13.webp',
    imagePosition: '50% 62%',
  },

  // ── LUXURY TIER (18 Desain) ──────────────────────────────────────────────────
  {
    id: 'luxury-1',
    name: 'Monochrome Star Concert',
    category: 'Luxury',
    priceRange: 'Rp145.000 – Rp175.000',
    recommendedShape: 'Almond - Medium',
    description:
      'Desain kustom monokrom hitam-putih dengan bintang, aksen perak, dan detail grafis tajam khusus momen konser spesial.',
    img: '/images/catalog/luxury/ditangan/luxury-1.webp',
    imagePosition: '50% 24%',
  },
  {
    id: 'luxury-2',
    name: 'Scarlet Pulse Graphic',
    category: 'Luxury',
    priceRange: 'Rp145.000 – Rp175.000',
    recommendedShape: 'Oval - Short',
    description:
      'Paduan merah menyala, putih, dan hitam dengan lukisan detail ikonik yang tampil stand-out di konser maupun acara malam.',
    img: '/images/catalog/luxury/ditangan/luxury-2.webp',
    imagePosition: '50% 30%',
  },
  {
    id: 'luxury-3',
    name: 'Midnight Ocean Cat Eye',
    category: 'Luxury',
    priceRange: 'Rp135.000 – Rp165.000',
    recommendedShape: 'Almond - Medium',
    description:
      'Efek magnetik biru laut dalam dipadukan tekstur ombak 3D dan ornamen emas halus bernuansa samudra malam.',
    img: '/images/catalog/luxury/ditangan/luxury-3.webp',
  },
  {
    id: 'luxury-4',
    name: 'Sapphire Swan Artistry',
    category: 'Luxury',
    priceRange: 'Rp155.000 – Rp184.690',
    recommendedShape: 'Almond - Medium',
    description:
      'Lukisan tangan angsa putih elegan di atas gradasi biru safir dan es dengan garis emas mikro yang puitis.',
    img: '/images/catalog/luxury/ditangan/luxury-4.webp',
  },
  {
    id: 'luxury-5',
    name: 'Y2K Monochrome Square',
    category: 'Luxury',
    priceRange: 'Rp139.000 – Rp169.000',
    recommendedShape: 'Square - Medium',
    description:
      'Kuku square bernuansa Y2K dengan aksen angka, pita mini, salib metalik, dan charm kristal yang edgy sekaligus chic.',
    img: '/images/catalog/luxury/ditangan/luxury-5.webp',
    imagePosition: '50% 34%',
  },
  {
    id: 'luxury-6',
    name: 'Pastel Dream Character',
    category: 'Luxury',
    priceRange: 'Rp115.000 – Rp145.000',
    recommendedShape: 'Almond - Medium',
    description:
      'Warna putih lilac lembut dihiasi ilustrasi karakter imut lukis tangan dan aksen titik kristal yang manis.',
    img: '/images/catalog/luxury/ditangan/luxury-6.webp',
  },
  {
    id: 'luxury-7',
    name: 'Gothic Bloom Obsidian',
    category: 'Luxury',
    priceRange: 'Rp149.000 – Rp179.000',
    recommendedShape: 'Almond - Medium',
    description:
      'Perpaduan hitam pekat dan merah gelap dengan bunga 3D biru kobalt, mawar merah, serta detail gothic elegan.',
    img: '/images/catalog/luxury/dicase/luxury-7.webp',
    imagePosition: '50% 60%',
  },
  {
    id: 'luxury-8',
    name: 'Coquette Ribbon & Shell',
    category: 'Luxury',
    priceRange: 'Rp145.000 – Rp175.000',
    recommendedShape: 'Coffin - Medium',
    description:
      'Desain coquette pink pastel lengkap dengan pita 3D, tekstur kerang, mutiara mini, dan kristal berkilau yang feminin.',
    img: '/images/catalog/luxury/dicase/luxury-8.webp',
    imagePosition: '56% 58%',
  },
  {
    id: 'luxury-9',
    name: 'Velvet Berry 3D Emboss',
    category: 'Luxury',
    priceRange: 'Rp155.000 – Rp184.690',
    recommendedShape: 'Coffin - Long',
    description:
      'Warna merah berry dan putih susu dengan teknik 3D swirl, tekstur emboss, dan gel transparan berdimensi tinggi.',
    img: '/images/catalog/luxury/dicase/luxury-9.webp',
  },
  {
    id: 'luxury-10',
    name: 'Nocturne Botanical Swan',
    category: 'Luxury',
    priceRange: 'Rp155.000 – Rp184.690',
    recommendedShape: 'Almond - Medium',
    description:
      'Lukisan tangan bunga lily putih, poppy merah, dan angsa di atas latar biru malam nan dramatis dan puitis.',
    img: '/images/catalog/luxury/dicase/luxury-10.webp',
    imagePosition: '50% 56%',
  },
  {
    id: 'luxury-11',
    name: 'Baroque Sculpture Gold',
    category: 'Luxury',
    priceRange: 'Rp159.000 – Rp184.690',
    recommendedShape: 'Almond - Medium',
    description:
      'Karya nail art bergaya barok artistik memadukan pahatan relief, aksen daun emas, dan palet zaitun-hitam eksklusif.',
    img: '/images/catalog/luxury/dicase/luxury-11.webp',
    imagePosition: '50% 58%',
  },
  {
    id: 'luxury-12',
    name: 'Ruby Heart Cat Eye',
    category: 'Luxury',
    priceRange: 'Rp125.000 – Rp155.000',
    recommendedShape: 'Almond - Medium',
    description:
      'Efek cat eye merah ruby berpadu kilau perak dengan motif hati lukis tangan yang romantis dan playful.',
    img: '/images/catalog/luxury/ditangan/luxury-12.webp',
  },
  {
    id: 'luxury-13',
    name: 'Midnight Melody Art',
    category: 'Luxury',
    priceRange: 'Rp135.000 – Rp165.000',
    recommendedShape: 'Almond - Short',
    description:
      'Perpaduan biru dongker dan maroon dengan ilustrasi tuts piano, bintang emas, dan aksen hati bernuansa musikal.',
    img: '/images/catalog/luxury/ditangan/luxury-13.webp',
  },
  {
    id: 'luxury-14',
    name: 'Celestial Starry Script',
    category: 'Luxury',
    priceRange: 'Rp139.000 – Rp169.000',
    recommendedShape: 'Almond - Short',
    description:
      'Latar langit malam biru gelap diperkaya garis konstelasi emas, kaligrafi tipis, dan ilustrasi mikro penuh detail.',
    img: '/images/catalog/luxury/ditangan/luxury-14.webp',
  },
  {
    id: 'luxury-15',
    name: 'Burgundy 3D Sakura Bloom',
    category: 'Luxury',
    priceRange: 'Rp149.000 – Rp179.000',
    recommendedShape: 'Almond - Medium',
    description:
      'Kelopak bunga sakura 3D berwarna berry-maroon di atas gradasi pink lembut dengan putik mutiara emas yang mewah.',
    img: '/images/catalog/luxury/ditangan/luxury-15.webp',
    imagePosition: '50% 52%',
  },
  {
    id: 'luxury-16',
    name: 'Cherry Blossom 3D Couture',
    category: 'Luxury',
    priceRange: 'Rp155.000 – Rp184.690',
    recommendedShape: 'Almond - Medium',
    description:
      'Kombinasi bunga pahatan 3D emas, ilustrasi ceri manis, dan aksen polkadot lembut bergaya editorial yang elegan.',
    img: '/images/catalog/luxury/ditangan/luxury-16.webp',
  },
  {
    id: 'luxury-17',
    name: 'Playful 3D Cartoon Art',
    category: 'Luxury',
    priceRange: 'Rp159.000 – Rp184.690',
    recommendedShape: 'Almond - Short',
    description:
      'Desain karakter kartun 3D buatan tangan yang ekspresif dengan detail warna cerah dan penuh keceriaan.',
    img: '/images/catalog/luxury/ditangan/luxury-17.webp',
  },
  {
    id: 'luxury-18',
    name: 'Retro Crimson Pop Art',
    category: 'Luxury',
    priceRange: 'Rp155.000 – Rp184.690',
    recommendedShape: 'Almond - Medium',
    description:
      'Ilustrasi pop-art retro bernuansa merah, hitam, dan pink dengan polkadot, pita kupu-kupu, serta lukisan karakter klasik.',
    img: '/images/catalog/luxury/dicase/luxury-18.webp',
  },

  // ── PRESTIGE TIER (8 Desain) ─────────────────────────────────────────────────
  {
    id: 'prestige-1',
    name: 'Crimson Anime Portrait Edition',
    category: 'Prestige',
    priceRange: 'Rp225.000 – Rp289.000',
    recommendedShape: 'Almond - Medium',
    description:
      'Lukisan mikro karakter anime berpresisi tinggi dengan detail nomor jersey, ornamen merah-hitam, dan finishing gel kaca.',
    img: '/images/catalog/prestige/ditangan/prestige-1.webp',
    imagePosition: '50% 32%',
  },
  {
    id: 'prestige-2',
    name: 'Obsidian Manga Brushwork',
    category: 'Prestige',
    priceRange: 'Rp225.000 – Rp289.000',
    recommendedShape: 'Almond - Medium',
    description:
      'Karya lukis tangan panel manga mikro berwarna burgundy dan hitam pekat dengan aksen sayap dan tipografi artistik.',
    img: '/images/catalog/prestige/ditangan/prestige-2.webp',
    imagePosition: '50% 32%',
  },
  {
    id: 'prestige-3',
    name: 'Vintage Crimson Mixed Media',
    category: 'Prestige',
    priceRange: 'Rp189.000 – Rp245.000',
    recommendedShape: 'Almond - Medium',
    description:
      'Eksplorasi mixed-media merah ruby dan kolase vintage sepia berpadu charm metalik 3D bergaya editorial avant-garde.',
    img: '/images/catalog/prestige/dicase/prestige-3.webp',
  },
  {
    id: 'prestige-4',
    name: 'Amber Leopard Couture',
    category: 'Prestige',
    priceRange: 'Rp239.000 – Rp309.000',
    recommendedShape: 'Stiletto - Long',
    description:
      'Desain couture bernuansa amber, cokelat tua, dan motif leopard diperkaya pita 3D, stud emas, serta rantai mutiara mewah.',
    img: '/images/catalog/prestige/dicase/prestige-4.webp',
  },
  {
    id: 'prestige-5',
    name: 'Sculpted 3D Marine Clay',
    category: 'Prestige',
    priceRange: 'Rp249.000 – Rp324.470',
    recommendedShape: 'Oval - Short',
    description:
      'Pahatan clay 3D hewan laut buatan tangan penuh dimensi di atas warna pastel biru es yang menggemaskan dan unik.',
    img: '/images/catalog/prestige/ditangan/prestige-5.webp',
  },
  {
    id: 'prestige-6',
    name: 'Kawaii 3D Patisserie Clay',
    category: 'Prestige',
    priceRange: 'Rp259.000 – Rp324.470',
    recommendedShape: 'Almond - Short',
    description:
      'Figur pahatan 3D es krim pastel, beruang imut, dan pita pink buatan tangan level artisan khusus kolektor desain kawaii.',
    img: '/images/catalog/prestige/dicase/prestige-6.webp',
    imagePosition: '55% 74%',
    imageScale: 1.08,
  },
  {
    id: 'prestige-7',
    name: 'Tropical Hibiscus 3D Glass',
    category: 'Prestige',
    priceRange: 'Rp219.000 – Rp285.000',
    recommendedShape: 'Stiletto - Long',
    description:
      'Kuku kaca transparan bernuansa toska laut dan jingga senja dengan pahatan bunga kembang sepatu 3D dan butiran emas.',
    img: '/images/catalog/prestige/ditangan/prestige-7.webp',
    imagePosition: '50% 42%',
  },
  {
    id: 'prestige-8',
    name: 'Savanna Floral 3D Couture',
    category: 'Prestige',
    priceRange: 'Rp249.000 – Rp324.470',
    recommendedShape: 'Stiletto - Long',
    description:
      'Perpaduan motif leopard krem, gradasi karamel, bunga pahatan 3D, dan charm cincin emas berstandar high-end salon.',
    img: '/images/catalog/prestige/ditangan/prestige-8.webp',
    imagePosition: '55% 58%',
  },
];

/**
 * 86 desain baru (foto kotak akrilik / 'Dalam Case').
 * Sumber: assets/Semua Tier/<Tier>/<nomor>.jpg -> public/images/catalog/<tier>/dicase/case-<nomor>.webp
 * Format tuple: [nomor sumber, nama, shape, deskripsi]
 */
type NewCaseEntry = [number, string, string, string];

const NEW_CASE_DESIGNS_BY_TIER: Record<Exclude<MainCategory, 'Semua'>, NewCaseEntry[]> = {
  Basic: [
    [26, 'Minimalist Navy Line', 'Almond', 'Dasar sheer nude bersih dengan aksen garis geometris tipis dan titik biru dongker.'],
    [30, 'Deep Maroon Petal Accent', 'Almond', 'Merah marun gelap glossy klasik dengan satu aksen jari kelopak bunga senada.'],
    [47, 'Leopard French & Hibiscus', 'Almond', 'Dasar nude hangat dengan ujung motif leopard cokelat dan lukisan bunga pink.'],
    [49, 'Terracotta Cinnamon Ombre', 'Squoval', 'Gradasi ombre halus warna terracotta hangat dengan hasil akhir super glossy.'],
    [52, 'Classic Amber Tortoiseshell', 'Almond', 'Motif tortoiseshell cokelat amber klasik yang berkilau merata di seluruh jari.'],
    [58, 'Rosy Jelly Cat-Eye French', 'Almond', 'Pink-mauve transparan bersih dengan pantulan cahaya cat-eye halus di ujung kuku.'],
    [59, 'Glazed Mocha White French', 'Almond', 'Cokelat moka mutiara cat-eye dengan garis French putih tegas dan kelopak halus.'],
    [65, 'Pastel Sorbet Star French', 'Almond', 'French tip warna-warni pastel kuning, biru, dan pink dengan motif bintang.'],
    [74, 'Mint Polka & Copper Star', 'Almond', 'Perpaduan hijau mint polka merah, copper cat-eye, dan aksen bintang mungil.'],
    [76, 'Milky White Lucky Clover', 'Squoval', 'Putih susu polos bersih dengan aksen lukisan daun semanggi hijau beruntung.'],
    [77, 'Matcha Cat-Eye Ladybug', 'Almond', 'Hijau matcha cat-eye lembut dengan lukisan kumbang kepik merah mungil.'],
    [80, 'Rainbow Jewel Cat-Eye Tip', 'Almond', 'Dasar pink sheer dengan kilau ujung cat-eye lima warna permata berbeda.'],
    [82, 'Peach Matcha Tiny Blossom', 'Squoval', 'Nuansa musim semi pink koral, hijau sage, dan marmer peach berbunga putih kecil.'],
    [91, 'Cherry Syrup Sparkle Cat-Eye', 'Almond', 'Blush aura merah ceri jernih dengan tepian silver cat-eye dan partikel glitter halus.'],
    [96, 'Toybox Character French', 'Almond', 'Dasar taupe cat-eye dengan ujung French lukisan ikonik tema mainan masa kecil.'],
  ],
  Classic: [
    [1, 'Blush Velvet Rose-Gold', 'Almond', 'Pink cat-eye lembut dengan lukisan kelopak rose-gold dan garis ujung emas tipis.'],
    [5, 'Slate Cat-Eye Starlight', 'Almond', 'Kombinasi abu-putih susu dan biru slate cat-eye dengan aksen bintang perak.'],
    [7, 'Midnight Wave & Gold Star', 'Almond', 'Gelombang diagonal navy cat-eye dan krem lembut dengan aksen garis serta bintang emas.'],
    [9, 'Mauve Cat-Eye Lily', 'Almond', 'Dusty pink cat-eye smile line dengan lukisan bunga lily putih dan daun hijau.'],
    [16, 'Wine Marble Cat-Eye', 'Squoval', 'Efek marmer burgundy pekat di atas dasar silver-white cat-eye berkilau.'],
    [17, 'Silver Mist 3D Ribbon', 'Almond', 'Putih susu dan taupe cat-eye dengan aksen pita silver chrome 3D dan bintang perak.'],
    [18, 'Tropical Hibiscus Lime', 'Almond', 'Dasar nude segar dengan ujung hijau lime dan lukisan bunga sepatu pink-putih.'],
    [22, 'Taupe Cat-Eye Gold Vein', 'Almond', 'Cokelat taupe cat-eye elegan dengan list emas 3D dan urat marmer emas.'],
    [31, 'Mahogany Cat-Eye Gold Wire', 'Almond', 'Cokelat kemerahan cat-eye dan aksen champagne gold dengan lekuk garis emas halus.'],
    [34, 'Crimson French & Silver Bow', 'Almond', 'Merah marun pekat dan nude negative-space dengan charm pita perak 3D.'],
    [51, 'Quirky Retro Pop Mix', 'Oval', 'Kombinasi warna retro polka oranye, kotak ungu, bintang pink, dan motif spiral.'],
    [55, 'Groovy 70s Daisy & Polka', 'Almond', 'Mix motif bunga daisy retro warna kontras dan polka dot hitam-putih.'],
    [60, 'Union Jack & Silver Rock', 'Almond', 'Perpaduan merah, navy, putih dengan lukisan bendera Union Jack dan chrome perak.'],
    [61, 'Monochrome Piano & Melody', 'Almond', 'Tema musik hitam-putih klasik dengan tuts piano, not balok, dan polka dot.'],
    [62, 'Retro Sky & Espresso Cat-Eye', 'Almond', 'Kombinasi unik cokelat kopi cat-eye, biru langit aura, dan garis geometris.'],
    [67, 'Oriental Porcelain & Geisha', 'Almond', 'Ukiran timbul putih-merah artistik dengan kelopak airbrush dan ilustrasi oriental.'],
    [68, 'Baby Blue Tartan & Cherry', 'Squoval', 'Kotak-kotak biru muda manis dengan lukisan buah ceri merah dan pita.'],
    [69, 'Espresso Cat-Eye & Polka Bow', 'Almond', 'Cokelat espresso cat-eye hangat berpadu krem polka cokelat dan lukisan pita.'],
    [71, 'Sage Lotus & Rose-Gold Vine', 'Almond', 'Hijau sage tenang dan blush nude dengan lukisan lotus putih dan garis metalik.'],
    [72, 'Red Sunburst & White Bow', 'Almond', 'Pancaran garis merah-emas mutiara dengan pita putih 3D, bunga pink, dan permata.'],
    [73, 'Ocean Blue & Coral 3D Bloom', 'Squoval', 'Kontras segar biru laut dan merah koral jelly dengan ukiran bunga 3D dan mutiara.'],
    [78, 'Choco Mint Polka & Star', 'Almond', 'Kombinasi retro cokelat tua polka putih, hijau mint polka cokelat, dan bintang.'],
    [87, 'Sunset Jet & Apple Sky', 'Almond', 'Gradasi langit senja biru-keemasan dengan ilustrasi pesawat putih, apel, dan awan.'],
    [90, 'Sweet Choco Star & Script', 'Almond', 'Perpaduan polka cokelat, glitter perak bertulisan merah, dan bintang putih 3D.'],
  ],
  Luxury: [
    [2, 'Cocoa Tortoise & Hibiscus', 'Almond', 'Perpaduan tortoiseshell French, polka dot monokrom, dan aksen bunga cokelat 3D.'],
    [3, 'Pearl Beaded Blossom', 'Almond', 'Pearl white French anggun dengan rantai manik emas di garis senyum dan bunga 3D.'],
    [4, 'Celestial Sapphire Marble', 'Almond', 'Marmer biru langit dengan ukiran garis chrome perak dan permata biru safir.'],
    [8, 'Champagne Gold Petal', 'Almond', 'Warm nude dengan sculpted gold French swirl, bintang emas, dan bunga putih 3D.'],
    [10, 'Ruby Cat-Eye & 3D Heart', 'Almond', 'Merah ruby cat-eye mewah dengan list chrome perak dan aksen hati merah 3D.'],
    [11, 'Latte Cat-Eye Blossom', 'Squoval', 'Beige-champagne cat-eye hangat dengan bunga 3D transparan dan kristal permata.'],
    [14, 'Garnet Glitter & White Rose', 'Almond', 'Merah marun glitter dengan list ujung emas, kristal kutikula, dan lukisan bunga putih.'],
    [15, 'Coquette Pink Bow & Sakura', 'Almond', 'Pink-taupe French manis dengan pita putih 3D mungil, sakura pink 3D, dan polka.'],
    [19, 'Autumn Tartan & Tortoise', 'Almond', 'Mix motif argyle marun, tartan gelap, tortoiseshell, dan bingkai emas 3D.'],
    [23, 'Bronze Cat-Eye & Amber Shell', 'Almond', 'Espresso-bronze cat-eye bertabur permata dengan tekstur kerang 3D warna peach.'],
    [24, 'Berry Aura & Leopard Star', 'Almond', 'Blush aura marun dengan leopard French tip dan bintang putih 3D mutiara.'],
    [25, 'Coffee Tortoise & Bloom', 'Almond', 'Cokelat kopi aura berpadu tortoiseshell French, bunga 3D transparan, dan stud emas.'],
    [27, 'Espresso Gold Butterfly Wing', 'Almond', 'Cokelat tua cat-eye dan krem mutiara dengan ukiran sayap kupu-kupu emas 3D.'],
    [29, 'Polka Coquette Gold Bow', 'Almond', 'Nude pink manis dengan polka cokelat, charm pita emas, dan bunga 3D.'],
    [44, 'Cyber Navy Chrome & Pearl', 'Squoval', 'Navy cat-eye dengan detail chrome perak, bintang 3D, dan hati mutiara.'],
    [50, 'Gothic Blood & Gold Filigree', 'Almond', 'Gradasi merah gelap-hitam dramatis dengan ukiran bulan sabit dan bintang emas antik.'],
    [54, 'Liquid Silver & Velvet Heart', 'Coffin', 'Pink cat-eye lembut berbingkai chrome perak cair, manik silver, dan bintang hitam.'],
    [57, 'Sunset Blossom & Pearl Dew', 'Almond', 'Gradasi pink-koral hangat dengan lukisan bunga, kelopak 3D, dan manik emas.'],
    [63, 'Champagne Glitter & Gold Heart', 'Almond', 'Kilau champagne cat-eye berlist emas, glitter rose-gold, dan charm hati emas.'],
    [64, 'Rainbow Crystal Confetti', 'Almond', 'Dasar nude susu dengan taburan permata warna-warni berkilau dari ujung kuku.'],
    [66, 'Bridal Lace & Gold Ring Polka', 'Almond', 'Motif renda putih anggun berpadu polka hitam-putih, cincin emas, dan bunga 3D.'],
    [70, 'Midnight Neon Lily & Dew', 'Almond', 'Dasar hitam dan marun pekat dengan lukisan lily biru-toska menyala serta tetes air 3D.'],
    [75, 'Pink Cat-Eye & Chrome Rim', 'Almond', 'Marmer putih susu dan pink cat-eye dengan garis ujung silver chrome dan permata.'],
    [84, 'Blueberry Lemon Cottagecore', 'Squoval', 'Tema piknik segar dengan blueberry 3D, bunga hydrangea biru 3D, dan garis kuning.'],
    [85, 'Sunbeam Pastel Gold French', 'Almond', 'French pastel warna-warni berbingkai emas dengan ornamen matahari dan bunga 3D.'],
    [89, 'Dewy Pink Lily & Pearl', 'Almond', 'Bunga lily 3D pink lembut berpadu dengan taburan mutiara kecil dan nuansa kerang.'],
    [95, 'Pixie Butterfly Wing & Vine', 'Almond', 'Lukisan sayap kupu-kupu metalik biru-hijau dengan motif alam dan sulur emas.'],
    [97, 'Baby Pink Rhinestone Cross', 'Squoval', 'Pink muda berkilau lembut dengan susunan permata salib besar dan bintang perak.'],
    [99, 'Vintage Rose & Gold Scroll', 'Almond', 'Pink cat-eye berujung emas dan putih mutiara dengan lukisan mawar klasik bersulur emas.'],
    [100, 'Bridal Pearl Crystal Smile', 'Squoval', 'Champagne mutiara anggun dengan ujung silver lembut dan lengkung kristal jernih.'],
  ],
  Prestige: [
    [6, 'Navy Sailor & Cute Pop', 'Almond', 'Polka navy playful dengan karakter 3D timbul, bintang putih 3D, dan ilustrasi ikan.'],
    [12, 'Zootopia Character Pop', 'Almond', 'Lukisan tangan detail karakter kartun menggemaskan dengan motif donat dan wortel.'],
    [13, 'Teal Jade & Crystal Butterfly', 'Almond', 'Teal cat-eye berkilau dengan kelopak bunga 3D biru, garis emas, dan charm kupu-kupu kristal.'],
    [20, 'Pink Gingham & 3D Monkey', 'Almond', 'French kotak-kotak pink pastel dengan figur karakter monyet 3D dan pisang mungil.'],
    [28, 'Grunge Band & Silver Chain', 'Almond', 'Desain statement ekspresif hitam-merah dengan aksen rantai perak asli.'],
    [35, 'Fairy Butterfly & Crystal Ring', 'Almond', 'Pink shimmer lembut dengan lukisan kupu-kupu putih, bunga 3D, dan cincin kristal.'],
    [36, 'Baroque Rose & Pearl Shell', 'Almond', 'Tekstur kerang mutiara, mawar putih 3D kembar, pita putih, dan ukiran sulur emas.'],
    [48, 'Wonderland Queen of Hearts', 'Almond', 'Tema kerajaan kartu hati dengan aksen mahkota emas, pita merah, dan kupu-kupu 3D.'],
    [53, 'Streetwear Skull & Chrome', 'Squoval', 'Gaya streetwear monokrom-merah dengan medali bunga silver 3D dan grafis kontras.'],
    [56, 'Icy Blue Penguin & Ripple', 'Almond', 'Nuansa biru es dengan karakter pinguin berpita 3D, riak air bening, dan kristal.'],
    [83, 'K-Pop Mascot & Cloud Pop', 'Almond', 'Desain custom fandom pastel dengan karakter boneka 3D, awan timbul, dan bintang.'],
    [86, '3D Panda & Bamboo Sakura', 'Almond', 'Figur panda 3D menggemaskan berpadu bambu hijau timbul dan bunga sakura pink.'],
    [88, 'Holo Glitter Mascot Pop', 'Almond', 'Dasar glitter bintang pastel berkilau dengan lukisan karakter kartun warna-warni.'],
    [92, 'Gothic Black & Molten Silver', 'Almond', 'Hitam pekat dengan ukiran salib silver 3D, efek lelehan chrome, dan detail rantai.'],
    [93, 'Crimson Stiletto Deathbat', 'Stiletto', 'Stiletto merah metalik tajam bergaya rock gothic dengan mawar 3D dan ilustrasi detail.'],
    [94, 'Pink Metal Deathbat & Spine', 'Almond', 'Sentuhan gothic merah muda metalik dengan ornamen tulang silver 3D dan hati berduri.'],
    [98, 'Edgy Pink Wing & Gem Chain', 'Almond', 'Kombinasi glamor sayap putih 3D, susunan permata warna-warni, dan aksen chrome.'],
  ],
};

const NEW_CASE_RAW_DESIGNS: RawCatalogDesignItem[] = (
  Object.keys(NEW_CASE_DESIGNS_BY_TIER) as Array<Exclude<MainCategory, 'Semua'>>
).flatMap((tier) => {
  const folder = tier.toLowerCase();
  return NEW_CASE_DESIGNS_BY_TIER[tier].map(([num, name, shape, description]) => ({
    id: `${folder}-case-${num}`,
    name,
    category: tier,
    priceRange: TIER_STANDARD_PRICE[tier],
    recommendedShape: shape,
    description,
    img: `/images/catalog/${folder}/dicase/case-${num}.webp`,
  }));
});

export const CATALOG_DESIGNS: CatalogDesignItem[] = [
  ...NEW_CASE_RAW_DESIGNS.map((item) => ({ ...item, isNewCollection: true })),
  ...RAW_CATALOG_DESIGNS.map((item) => ({ ...item, isNewCollection: false })),
].map((item) => {
  const fileName = getFileName(item.img);
  const isCase = isCaseImagePath(item.img);
  const displayType: CatalogDisplayType = isCase ? 'case' : 'hand';
  const sortPriority: CatalogSortPriority = isCase
    ? 3
    : HAND_PRIORITY_2_FILES.has(fileName)
      ? 2
      : HAND_PRIORITY_1_FILES.has(fileName)
        ? 1
        : 1;

  const smartCrop = SMART_FOCAL_CROPS[fileName];

  return {
    ...item,
    displayType,
    sortPriority,
    imagePosition: smartCrop ? smartCrop.objectPosition : item.imagePosition,
    imageScale: smartCrop ? smartCrop.scale : item.imageScale,
    imageFilter: smartCrop?.filter ?? item.imageFilter,
  };
});
