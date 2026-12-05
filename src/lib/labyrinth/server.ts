import "server-only";
import { db } from "@/lib/db";
import { parseWalk, serializeWalk, type Walk } from "./walk";

/**
 * Průchod labyrintem na straně serveru.
 *
 * Jeden rozdělaný průchod na účet. Víc jich mít nemá smysl: hledá se
 * jeden cíl a dvě rozdělaná hledání vedle sebe by znamenala jen dvě
 * poloviny. Kdo chce začít znovu, starý průchod přepíše.
 *
 * Odpovědi se ukládají jako text a šifrují se podle názvu sloupce
 * (`answersJson`, viz `lib/crypto/prisma-extension.ts`).
 */

export type StoredWalk = {
  id: string;
  walk: Walk;
  /** Kdy průchod poprvé sáhl na model. Podle toho se počítá strop. */
  aiUsedAt: Date | null;
  finishedAt: Date | null;
};

/** Rozdělaný průchod uživatele, nebo `null`, když žádný nemá. */
export async function loadWalk(userId: string): Promise<StoredWalk | null> {
  const row = await db.labyrinthWalk.findFirst({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      answersJson: true,
      aiUsedAt: true,
      finishedAt: true,
    },
  });

  if (!row) return null;

  return {
    id: row.id,
    walk: parseWalk(row.answersJson),
    aiUsedAt: row.aiUsedAt,
    finishedAt: row.finishedAt,
  };
}

/**
 * Konkrétní průchod uživatele.
 *
 * Formulář cíle si průchod hledá podle `id` z adresy, ne jako „ten
 * poslední“. Poslední nemusí být ten, ze kterého člověk odešel: stačí
 * jedno zpožděné uložení, které založí nový záznam, a formulář by se
 * otevřel prázdný. Vlastnictví je v podmínce.
 */
export async function loadWalkById(
  userId: string,
  walkId: string,
): Promise<StoredWalk | null> {
  const row = await db.labyrinthWalk.findFirst({
    where: { id: walkId, userId },
    select: {
      id: true,
      answersJson: true,
      aiUsedAt: true,
      finishedAt: true,
    },
  });

  if (!row) return null;

  return {
    id: row.id,
    walk: parseWalk(row.answersJson),
    aiUsedAt: row.aiUsedAt,
    finishedAt: row.finishedAt,
  };
}

/**
 * Uloží průchod. Založí ho, když ještě žádný není.
 *
 * Režim se ukládá i zvlášť, mimo šifrovaný text: je to náš vlastní
 * klíč, ne slova uživatele, a podle něj se dá spočítat, která cesta
 * se lidem zamlouvá, aniž by se komukoliv četly odpovědi.
 */
export async function saveWalk({
  userId,
  walkId,
  walk,
}: {
  userId: string;
  walkId?: string;
  walk: Walk;
}): Promise<string> {
  const data = {
    mode: walk.answers.crossroads?.mode ?? null,
    answersJson: serializeWalk(walk),
    finishedAt: walk.chosen ? new Date() : null,
  };

  if (walkId) {
    // Vlastnictví je v podmínce, ne v kontrole po načtení: cizí průchod
    // se nepřepíše ani tomu, kdo zná jeho id.
    const { count } = await db.labyrinthWalk.updateMany({
      where: { id: walkId, userId },
      data,
    });
    if (count === 1) return walkId;
  }

  const created = await db.labyrinthWalk.create({
    data: { userId, ...data },
    select: { id: true },
  });

  return created.id;
}

/** Smaže průchod i se vším, co v něm člověk napsal. */
export async function deleteWalk({
  userId,
  walkId,
}: {
  userId: string;
  walkId: string;
}): Promise<boolean> {
  const { count } = await db.labyrinthWalk.deleteMany({
    where: { id: walkId, userId },
  });

  return count === 1;
}
