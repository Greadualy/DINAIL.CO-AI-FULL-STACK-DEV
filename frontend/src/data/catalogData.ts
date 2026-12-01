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

/** 14 foto kotak mika ('case') */
const CASE_IMAGE_FILES = new Set<string>([
  'basic-2.webp',
  'classic-5.webp',
  'classic-6.webp',
  'classic-7.webp',
  'classic-9.webp',
  'luxury-7.webp',
  'luxury-8.webp',
  'luxury-9.webp',
  'luxury-10.webp',
  'luxury-11.webp',
  'luxury-18.webp',
  'prestige-3.webp',
  'prestige-4.webp',
  'prestige-6.webp',
]);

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
    img: '/images/catalog/basic/basic-1.webp',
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
    img: '/images/catalog/basic/basic-2.webp',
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
    img: '/images/catalog/basic/basic-3.webp',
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
    img: '/images/catalog/basic/basic-4.webp',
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
    img: '/images/catalog/basic/basic-5.webp',
  },
  {
    id: 'basic-6',
    name: 'Soft Pearl Cat Eye',
    category: 'Basic',
    priceRange: 'Rp85.000 – Rp110.160',
    recommendedShape: 'Almond - Short',
    description:
      'Efek velvet cat eye bernuansa pink mutiara yang manis, ringan dipakai, dan berkilau lembut mengikuti cahaya.',
    img: '/images/catalog/basic/basic-6.webp',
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
    img: '/images/catalog/classic/classic-1.webp',
  },
  {
    id: 'classic-2',
    name: 'Milky Pink Glazed',
    category: 'Classic',
    priceRange: 'Rp69.999 – Rp89.000',
    recommendedShape: 'Almond - Medium',
    description:
      'Warna pink susu dengan lapisan kilap glazed pearl halus untuk tampilan feminin, bersih, dan elegan.',
    img: '/images/catalog/classic/classic-2.webp',
  },
  {
    id: 'classic-3',
    name: 'Misty Denim Wave',
    category: 'Classic',
    priceRange: 'Rp85.000 – Rp109.000',
    recommendedShape: 'Almond - Short',
    description:
      'Paduan warna biru denim lembut dengan garis gelombang chrome tipis yang memberi sentuhan artistik minimalis.',
    img: '/images/catalog/classic/classic-3.webp',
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
    img: '/images/catalog/classic/classic-4.webp',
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
    img: '/images/catalog/classic/classic-5.webp',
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
    img: '/images/catalog/classic/classic-6.webp',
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
    img: '/images/catalog/classic/classic-7.webp',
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
    img: '/images/catalog/classic/classic-8.webp',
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
    img: '/images/catalog/classic/classic-9.webp',
  },
  {
    id: 'classic-10',
    name: 'Leopard French Tips',
    category: 'Classic',
    priceRange: 'Rp95.000 – Rp119.000',
    recommendedShape: 'Almond - Short',
    description:
      'French tips bermotif leopard amber di atas dasar pink susu dengan aksen garis hati tipis yang chic dan playful.',
    img: '/images/catalog/classic/classic-10.webp',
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
    img: '/images/catalog/classic/classic-11.webp',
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
    img: '/images/catalog/classic/classic-12.webp',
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
    img: '/images/catalog/classic/classic-13.webp',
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
    img: '/images/catalog/luxury/luxury-1.webp',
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
    img: '/images/catalog/luxury/luxury-2.webp',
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
    img: '/images/catalog/luxury/luxury-3.webp',
  },
  {
    id: 'luxury-4',
    name: 'Sapphire Swan Artistry',
    category: 'Luxury',
    priceRange: 'Rp155.000 – Rp184.690',
    recommendedShape: 'Almond - Medium',
    description:
      'Lukisan tangan angsa putih elegan di atas gradasi biru safir dan es dengan garis emas mikro yang puitis.',
    img: '/images/catalog/luxury/luxury-4.webp',
  },
  {
    id: 'luxury-5',
    name: 'Y2K Monochrome Square',
    category: 'Luxury',
    priceRange: 'Rp139.000 – Rp169.000',
    recommendedShape: 'Square - Medium',
    description:
      'Kuku square bernuansa Y2K dengan aksen angka, pita mini, salib metalik, dan charm kristal yang edgy sekaligus chic.',
    img: '/images/catalog/luxury/luxury-5.webp',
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
    img: '/images/catalog/luxury/luxury-6.webp',
  },
  {
    id: 'luxury-7',
    name: 'Gothic Bloom Obsidian',
    category: 'Luxury',
    priceRange: 'Rp149.000 – Rp179.000',
    recommendedShape: 'Almond - Medium',
    description:
      'Perpaduan hitam pekat dan merah gelap dengan bunga 3D biru kobalt, mawar merah, serta detail gothic elegan.',
    img: '/images/catalog/luxury/luxury-7.webp',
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
    img: '/images/catalog/luxury/luxury-8.webp',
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
    img: '/images/catalog/luxury/luxury-9.webp',
  },
  {
    id: 'luxury-10',
    name: 'Nocturne Botanical Swan',
    category: 'Luxury',
    priceRange: 'Rp155.000 – Rp184.690',
    recommendedShape: 'Almond - Medium',
    description:
      'Lukisan tangan bunga lily putih, poppy merah, dan angsa di atas latar biru malam nan dramatis dan puitis.',
    img: '/images/catalog/luxury/luxury-10.webp',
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
    img: '/images/catalog/luxury/luxury-11.webp',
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
    img: '/images/catalog/luxury/luxury-12.webp',
  },
  {
    id: 'luxury-13',
    name: 'Midnight Melody Art',
    category: 'Luxury',
    priceRange: 'Rp135.000 – Rp165.000',
    recommendedShape: 'Almond - Short',
    description:
      'Perpaduan biru dongker dan maroon dengan ilustrasi tuts piano, bintang emas, dan aksen hati bernuansa musikal.',
    img: '/images/catalog/luxury/luxury-13.webp',
  },
  {
    id: 'luxury-14',
    name: 'Celestial Starry Script',
    category: 'Luxury',
    priceRange: 'Rp139.000 – Rp169.000',
    recommendedShape: 'Almond - Short',
    description:
      'Latar langit malam biru gelap diperkaya garis konstelasi emas, kaligrafi tipis, dan ilustrasi mikro penuh detail.',
    img: '/images/catalog/luxury/luxury-14.webp',
  },
  {
    id: 'luxury-15',
    name: 'Burgundy 3D Sakura Bloom',
    category: 'Luxury',
    priceRange: 'Rp149.000 – Rp179.000',
    recommendedShape: 'Almond - Medium',
    description:
      'Kelopak bunga sakura 3D berwarna berry-maroon di atas gradasi pink lembut dengan putik mutiara emas yang mewah.',
    img: '/images/catalog/luxury/luxury-15.webp',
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
    img: '/images/catalog/luxury/luxury-16.webp',
  },
  {
    id: 'luxury-17',
    name: 'Playful 3D Cartoon Art',
    category: 'Luxury',
    priceRange: 'Rp159.000 – Rp184.690',
    recommendedShape: 'Almond - Short',
    description:
      'Desain karakter kartun 3D buatan tangan yang ekspresif dengan detail warna cerah dan penuh keceriaan.',
    img: '/images/catalog/luxury/luxury-17.webp',
  },
  {
    id: 'luxury-18',
    name: 'Retro Crimson Pop Art',
    category: 'Luxury',
    priceRange: 'Rp155.000 – Rp184.690',
    recommendedShape: 'Almond - Medium',
    description:
      'Ilustrasi pop-art retro bernuansa merah, hitam, dan pink dengan polkadot, pita kupu-kupu, serta lukisan karakter klasik.',
    img: '/images/catalog/luxury/luxury-18.webp',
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
    img: '/images/catalog/prestige/prestige-1.webp',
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
    img: '/images/catalog/prestige/prestige-2.webp',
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
    img: '/images/catalog/prestige/prestige-3.webp',
  },
  {
    id: 'prestige-4',
    name: 'Amber Leopard Couture',
    category: 'Prestige',
    priceRange: 'Rp239.000 – Rp309.000',
    recommendedShape: 'Stiletto - Long',
    description:
      'Desain couture bernuansa amber, cokelat tua, dan motif leopard diperkaya pita 3D, stud emas, serta rantai mutiara mewah.',
    img: '/images/catalog/prestige/prestige-4.webp',
  },
  {
    id: 'prestige-5',
    name: 'Sculpted 3D Marine Clay',
    category: 'Prestige',
    priceRange: 'Rp249.000 – Rp324.470',
    recommendedShape: 'Oval - Short',
    description:
      'Pahatan clay 3D hewan laut buatan tangan penuh dimensi di atas warna pastel biru es yang menggemaskan dan unik.',
    img: '/images/catalog/prestige/prestige-5.webp',
  },
  {
    id: 'prestige-6',
    name: 'Kawaii 3D Patisserie Clay',
    category: 'Prestige',
    priceRange: 'Rp259.000 – Rp324.470',
    recommendedShape: 'Almond - Short',
    description:
      'Figur pahatan 3D es krim pastel, beruang imut, dan pita pink buatan tangan level artisan khusus kolektor desain kawaii.',
    img: '/images/catalog/prestige/prestige-6.webp',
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
    img: '/images/catalog/prestige/prestige-7.webp',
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
    img: '/images/catalog/prestige/prestige-8.webp',
    imagePosition: '55% 58%',
  },
];

export const CATALOG_DESIGNS: CatalogDesignItem[] = RAW_CATALOG_DESIGNS.map((item) => {
  const fileName = getFileName(item.img);
  const isCase = CASE_IMAGE_FILES.has(fileName);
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
