CREATE TABLE IF NOT EXISTS "chat_mensagem" (
    "cha_id" SERIAL NOT NULL,
    "gru_id" INTEGER NOT NULL,
    "usu_id" BIGINT NOT NULL,
    "cha_conteudo" VARCHAR(2000),
    "cha_data" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cha_arquivo_nome" VARCHAR(255),
    "cha_arquivo_tipo" VARCHAR(150),
    "cha_arquivo_tamanho" INTEGER,
    "cha_arquivo_dados" BYTEA,

    CONSTRAINT "chat_mensagem_pkey" PRIMARY KEY ("cha_id")
);

CREATE INDEX IF NOT EXISTS "chat_mensagem_gru_id_cha_id_idx"
    ON "chat_mensagem"("gru_id", "cha_id");

CREATE INDEX IF NOT EXISTS "chat_mensagem_usu_id_cha_data_idx"
    ON "chat_mensagem"("usu_id", "cha_data" DESC);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chat_mensagem_gru_id_fkey'
      AND conrelid = 'chat_mensagem'::regclass
  ) THEN
    ALTER TABLE "chat_mensagem"
      ADD CONSTRAINT "chat_mensagem_gru_id_fkey"
      FOREIGN KEY ("gru_id") REFERENCES "grupo"("gru_id")
      ON DELETE CASCADE ON UPDATE NO ACTION;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chat_mensagem_usu_id_fkey'
      AND conrelid = 'chat_mensagem'::regclass
  ) THEN
    ALTER TABLE "chat_mensagem"
      ADD CONSTRAINT "chat_mensagem_usu_id_fkey"
      FOREIGN KEY ("usu_id") REFERENCES "usuario"("usu_id")
      ON DELETE CASCADE ON UPDATE NO ACTION;
  END IF;
END $$;
