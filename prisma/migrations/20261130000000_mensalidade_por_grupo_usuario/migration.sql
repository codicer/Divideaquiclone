ALTER TABLE "mensalidade"
ADD COLUMN IF NOT EXISTS "gru_id" INTEGER;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'mensalidade_gru_id_fkey'
      AND conrelid = 'mensalidade'::regclass
  ) THEN
    ALTER TABLE "mensalidade"
    ADD CONSTRAINT "mensalidade_gru_id_fkey"
    FOREIGN KEY ("gru_id") REFERENCES "grupo"("gru_id")
    ON DELETE CASCADE ON UPDATE NO ACTION;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "mensalidade_gru_id_usu_id_men_data_ven_key"
ON "mensalidade"("gru_id", "usu_id", "men_data_ven");

CREATE INDEX IF NOT EXISTS "mensalidade_gru_id_idx"
ON "mensalidade"("gru_id");
