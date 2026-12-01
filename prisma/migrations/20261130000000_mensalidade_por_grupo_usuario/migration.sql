ALTER TABLE "mensalidade"
ADD COLUMN "gru_id" INTEGER;

ALTER TABLE "mensalidade"
ADD CONSTRAINT "mensalidade_gru_id_fkey"
FOREIGN KEY ("gru_id") REFERENCES "grupo"("gru_id")
ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE UNIQUE INDEX "mensalidade_gru_id_usu_id_men_data_ven_key"
ON "mensalidade"("gru_id", "usu_id", "men_data_ven");

CREATE INDEX "mensalidade_gru_id_idx"
ON "mensalidade"("gru_id");
