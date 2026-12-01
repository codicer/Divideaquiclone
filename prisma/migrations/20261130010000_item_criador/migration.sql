ALTER TABLE "item"
ADD COLUMN "ite_criador_id" BIGINT;

UPDATE "item" AS i
SET "ite_criador_id" = g."gru_criador_id"
FROM "grupo" AS g
WHERE g."gru_id" = i."gru_id"
  AND i."ite_criador_id" IS NULL;

ALTER TABLE "item"
ADD CONSTRAINT "item_ite_criador_id_fkey"
FOREIGN KEY ("ite_criador_id") REFERENCES "usuario"("usu_id")
ON DELETE SET NULL ON UPDATE NO ACTION;

CREATE INDEX "item_ite_criador_id_idx" ON "item"("ite_criador_id");
