-- Profil „O mně" a volba, jestli se jím cíl řídí.
--
-- Pole pro odměny se přejmenovávají, ne kopírují. Šifra v nich nemá
-- vazbu na jméno sloupce, takže obsah přežije beze změny — ale aplikace
-- musí nová jména znát jako šifrovaná ve stejném nasazení, jinak by
-- ukázala změť znaků (viz lib/crypto/prisma-extension.ts).

-- AlterTable
ALTER TABLE "User" RENAME COLUMN "rewardLikes" TO "profileLikes";
ALTER TABLE "User" RENAME COLUMN "rewardDislikes" TO "profileDislikes";
ALTER TABLE "User" ADD COLUMN "profileAbout" TEXT,
ADD COLUMN "profileDay" TEXT,
ADD COLUMN "profileValues" TEXT,
ADD COLUMN "profileOther" TEXT;

-- AlterTable
ALTER TABLE "Goal" ADD COLUMN "useProfile" BOOLEAN NOT NULL DEFAULT false;
