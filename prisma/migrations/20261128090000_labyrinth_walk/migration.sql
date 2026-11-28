-- Průchod labyrintem — hledání cíle pro toho, kdo ho neumí pojmenovat.
--
-- Jeden řádek na jedno hledání, a jen pro přihlášené. Nepřihlášenému
-- se nezakládá nic: jeho průchod žije v prohlížeči, protože zakládat
-- lidem záznam s tím, co komu závidí a co nedodělali, jen proto, že se
-- přišli podívat, je přes čáru.
--
-- answersJson šifruje aplikace (viz lib/crypto/prisma-extension.ts),
-- takže v něm stojí šifra — proto text, ne json. Nikdy se do odpovědí
-- nedotazujeme, čtou se vždycky všechny najednou.
--
-- aiUsedAt nese strop: omezuje se počet průchodů s modelem za měsíc,
-- ne počet volání.

-- CreateTable
CREATE TABLE "LabyrinthWalk" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "mode" TEXT,
    "stationId" TEXT,
    "answersJson" TEXT,
    "aiUsedAt" TIMESTAMP(3),
    "goalId" TEXT,
    "finishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LabyrinthWalk_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LabyrinthWalk_userId_updatedAt_idx" ON "LabyrinthWalk"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "LabyrinthWalk_userId_aiUsedAt_idx" ON "LabyrinthWalk"("userId", "aiUsedAt");

-- AddForeignKey
ALTER TABLE "LabyrinthWalk" ADD CONSTRAINT "LabyrinthWalk_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Vlastní druh volání modelu pro labyrint.
--
-- Která ze tří zastavení to byla, stojí ve štítku záznamu. Strop na
-- labyrint se nepočítá odsud, ale z průchodů — tyhle záznamy slouží
-- k ceně, ne k omezení.
--
-- Postgres od verze 12 dovolí přidat hodnotu v transakci, pokud se ve
-- stejné transakci nepoužije. Tady se jen zavádí.
ALTER TYPE "AiOperation" ADD VALUE IF NOT EXISTS 'LABYRINTH';
