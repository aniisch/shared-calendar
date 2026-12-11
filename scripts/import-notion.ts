// Import unique des données Notion (page du couple) dans l'espace « Nous ».
//
//   DATABASE_URL=file:/var/www/calendar-couple/data/calendar.db \
//     npx tsx scripts/import-notion.ts data/notion-export-AAAA-MM-JJ.json
//
// Le fichier JSON (dans data/, jamais commité) contient les lignes déjà
// converties (enums de l'app, ids des comptes). Relancer le script ne crée
// pas de doublon : chaque ligne est retrouvée par son notionId.
// Les réunions datées dans le futur n'ont pas d'événement créé ici : les
// ouvrir et les enregistrer depuis l'onglet « Nous » le crée.

import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

interface Export {
  creatorId: string;
  activities: { notionId: string; title: string; category: string | null; budget: string | null; location: string | null; doneTogether: boolean }[];
  topics: { notionId: string; title: string; raisedById: string | null; priority: string; status: string }[];
  meetings: {
    notionId: string; title: string; type: string; status: string; date: string | null; isAllDay: boolean;
    organizerId: string | null; notes: string | null; topicsDiscussed: string[]; topicsResolved: string[];
  }[];
}

const file = process.argv[2];
if (!file) {
  console.error("Usage : npx tsx scripts/import-notion.ts data/notion-export-….json");
  process.exit(1);
}
const data = JSON.parse(readFileSync(file, "utf8")) as Export;

/** "AAAA-MM-JJ" → minuit heure locale (le serveur est en Europe/Paris). */
const localDay = (d: string | null) => {
  if (!d) return null;
  const [y, m, day] = d.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, day);
};

async function main() {
  const creator = await prisma.user.findUniqueOrThrow({ where: { id: data.creatorId }, select: { id: true } });
  const createdById = creator.id;
  const counts = { activities: 0, topics: 0, meetings: 0 };

  await prisma.$transaction(async (tx) => {
    for (const a of data.activities) {
      const fields = {
        title: a.title,
        category: a.category as never,
        budget: a.budget as never,
        location: a.location,
        doneTogether: a.doneTogether,
      };
      await tx.activity.upsert({ where: { notionId: a.notionId }, create: { ...fields, notionId: a.notionId, createdById }, update: fields });
      counts.activities++;
    }

    for (const t of data.topics) {
      const fields = { title: t.title, raisedById: t.raisedById, priority: t.priority as never, status: t.status as never };
      await tx.topic.upsert({ where: { notionId: t.notionId }, create: { ...fields, notionId: t.notionId, createdById }, update: fields });
      counts.topics++;
    }

    for (const m of data.meetings) {
      const fields = {
        title: m.title,
        type: m.type as never,
        status: m.status as never,
        date: localDay(m.date),
        isAllDay: m.isAllDay,
        organizerId: m.organizerId,
        notes: m.notes,
      };
      const meeting = await tx.coupleMeeting.upsert({
        where: { notionId: m.notionId },
        create: { ...fields, notionId: m.notionId, createdById },
        update: fields,
      });
      // Sujets abordés / résolus → ordre du jour de la réunion
      const resolved = new Set(m.topicsResolved);
      for (const [position, notionId] of [...new Set([...m.topicsDiscussed, ...m.topicsResolved])].entries()) {
        const topic = await tx.topic.findUnique({ where: { notionId }, select: { id: true } });
        if (!topic) continue;
        await tx.meetingItem.upsert({
          where: { meetingId_topicId: { meetingId: meeting.id, topicId: topic.id } },
          create: { meetingId: meeting.id, topicId: topic.id, position, outcome: resolved.has(notionId) ? "RESOLVED" : "PENDING" },
          update: {},
        });
      }
      counts.meetings++;
      if (fields.date && fields.date > new Date()) {
        console.log(`  à ouvrir dans « Nous » pour créer son événement : ${m.title}`);
      }
    }
  });

  console.log(`Import terminé : ${counts.activities} activités, ${counts.topics} sujets, ${counts.meetings} réunions`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
