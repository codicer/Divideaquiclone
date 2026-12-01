CREATE TABLE IF NOT EXISTS "item_rateio" (
    "ite_id" INTEGER NOT NULL,
    "usu_id" BIGINT NOT NULL,
    "itr_valor" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "item_rateio_pkey" PRIMARY KEY ("ite_id", "usu_id"),
    CONSTRAINT "item_rateio_ite_id_fkey" FOREIGN KEY ("ite_id") REFERENCES "item"("ite_id") ON DELETE CASCADE ON UPDATE NO ACTION,
    CONSTRAINT "item_rateio_usu_id_fkey" FOREIGN KEY ("usu_id") REFERENCES "usuario"("usu_id") ON DELETE CASCADE ON UPDATE NO ACTION
);

CREATE INDEX IF NOT EXISTS "item_rateio_usu_id_idx" ON "item_rateio"("usu_id");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'item_rateio_pkey'
      AND conrelid = 'item_rateio'::regclass
  ) THEN
    ALTER TABLE "item_rateio"
      ADD CONSTRAINT "item_rateio_pkey" PRIMARY KEY ("ite_id", "usu_id");
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'item_rateio_ite_id_fkey'
      AND conrelid = 'item_rateio'::regclass
  ) THEN
    ALTER TABLE "item_rateio"
      ADD CONSTRAINT "item_rateio_ite_id_fkey"
      FOREIGN KEY ("ite_id") REFERENCES "item"("ite_id")
      ON DELETE CASCADE ON UPDATE NO ACTION;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'item_rateio_usu_id_fkey'
      AND conrelid = 'item_rateio'::regclass
  ) THEN
    ALTER TABLE "item_rateio"
      ADD CONSTRAINT "item_rateio_usu_id_fkey"
      FOREIGN KEY ("usu_id") REFERENCES "usuario"("usu_id")
      ON DELETE CASCADE ON UPDATE NO ACTION;
  END IF;
END $$;
