// Sauvegarde de la base SQLite du calendrier (même principe que popote).
//
//   node --env-file=.env.production scripts/backup-db.mjs
//     → data/backups/calendar-AAAA-MM-JJ.db, garde les 7 dernières
//
// VACUUM INTO : copie cohérente même si l'app écrit (WAL), sans bloquer les
// lectures. La copie est vérifiée (integrity_check) avant de remplacer quoi
// que ce soit.
//
// Restauration (app arrêtée : pm2 stop calendar) :
//   cp data/backups/calendar-AAAA-MM-JJ.db data/calendar.db
//   rm -f data/calendar.db-wal data/calendar.db-shm
//   pm2 start calendar

import { PrismaClient } from "@prisma/client";
import { chmodSync, mkdirSync, readdirSync, renameSync, rmSync } from "node:fs";
import path from "node:path";

const KEEP = 7;
const root = path.resolve(import.meta.dirname, "..");
const dir = path.join(root, "data", "backups");

const url = process.env.DATABASE_URL ?? "";
if (!url.startsWith("file:")) {
  console.error("DATABASE_URL doit pointer vers un fichier SQLite (file:…)");
  process.exit(1);
}

const now = new Date();
const day = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"), String(now.getDate()).padStart(2, "0")].join("-");
const target = path.join(dir, `calendar-${day}.db`);
const tmp = `${target}.tmp`;

mkdirSync(dir, { recursive: true, mode: 0o700 });
rmSync(tmp, { force: true });

const db = new PrismaClient();
try {
  await db.$executeRawUnsafe(`VACUUM INTO '${tmp.replaceAll("'", "''")}'`);
} finally {
  await db.$disconnect();
}

const check = new PrismaClient({ datasources: { db: { url: `file:${tmp}` } } });
try {
  const [row] = await check.$queryRawUnsafe("PRAGMA integrity_check");
  const result = Object.values(row)[0];
  if (result !== "ok") throw new Error(`copie corrompue : ${result}`);
} finally {
  await check.$disconnect();
}

chmodSync(tmp, 0o600);
renameSync(tmp, target);

const old = readdirSync(dir)
  .filter((f) => /^calendar-\d{4}-\d{2}-\d{2}\.db$/.test(f))
  .sort()
  .reverse()
  .slice(KEEP);
for (const f of old) rmSync(path.join(dir, f));

console.log(`${new Date().toLocaleString("fr-FR")} sauvegarde OK : ${path.relative(root, target)}${old.length ? `, ${old.length} ancienne(s) supprimée(s)` : ""}`);
