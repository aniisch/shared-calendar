// Génère les icônes de l'app depuis public/brand/logo-source.jpg.
//   node scripts/make-icons.mjs
// Les coins blancs du logo (arrondi ≈ 400 px sur 2048) sont remplacés par un
// dégradé reprenant ses couleurs : iOS et Android appliquent leur propre masque.
import sharp from "sharp";

const SRC = "public/brand/logo-source.jpg";
const S = 2048;
const R = 420; // un peu plus que l'arrondi réel, pour retirer le liseré blanc

const background = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="rgb(223,95,70)"/><stop offset="1" stop-color="rgb(26,39,56)"/>
  </linearGradient></defs>
  <rect width="${S}" height="${S}" fill="url(#g)"/></svg>`);
const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}">
  <rect width="${S}" height="${S}" rx="${R}" ry="${R}" fill="#fff"/></svg>`);

const art = await sharp(SRC).ensureAlpha().composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
const full = await sharp(background).composite([{ input: art }]).png().toBuffer();

const out = [
  ["public/icons/icon-192.png", 192],
  ["public/icons/icon-512.png", 512],
  ["public/icons/icon-maskable-512.png", 512],
  ["src/app/apple-icon.png", 180],
  ["src/app/icon.png", 192],
];
for (const [file, size] of out) {
  await sharp(full).resize(size, size).flatten({ background: "#1a2738" }).png({ compressionLevel: 9 }).toFile(file);
  console.log(file, size);
}
