CREATE TABLE IF NOT EXISTS "token_redefinicao_senha" (
    "trs_id" SERIAL NOT NULL,
    "usu_id" BIGINT NOT NULL,
    "trs_hash" CHAR(64) NOT NULL,
    "trs_expira_em" TIMESTAMP(6) NOT NULL,
    "trs_criado_em" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "trs_usado_em" TIMESTAMP(6),

    CONSTRAINT "token_redefinicao_senha_pkey" PRIMARY KEY ("trs_id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "token_redefinicao_senha_trs_hash_key"
    ON "token_redefinicao_senha"("trs_hash");

CREATE INDEX IF NOT EXISTS "token_redefinicao_senha_usu_id_trs_criado_em_idx"
    ON "token_redefinicao_senha"("usu_id", "trs_criado_em" DESC);

CREATE INDEX IF NOT EXISTS "token_redefinicao_senha_trs_expira_em_idx"
    ON "token_redefinicao_senha"("trs_expira_em");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'token_redefinicao_senha_usu_id_fkey'
      AND conrelid = 'token_redefinicao_senha'::regclass
  ) THEN
    ALTER TABLE "token_redefinicao_senha"
      ADD CONSTRAINT "token_redefinicao_senha_usu_id_fkey"
      FOREIGN KEY ("usu_id") REFERENCES "usuario"("usu_id")
      ON DELETE CASCADE ON UPDATE NO ACTION;
  END IF;
END $$;
