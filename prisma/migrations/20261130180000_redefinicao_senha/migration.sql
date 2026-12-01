CREATE TABLE "token_redefinicao_senha" (
    "trs_id" SERIAL NOT NULL,
    "usu_id" BIGINT NOT NULL,
    "trs_hash" CHAR(64) NOT NULL,
    "trs_expira_em" TIMESTAMP(6) NOT NULL,
    "trs_criado_em" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "trs_usado_em" TIMESTAMP(6),

    CONSTRAINT "token_redefinicao_senha_pkey" PRIMARY KEY ("trs_id")
);

CREATE UNIQUE INDEX "token_redefinicao_senha_trs_hash_key"
    ON "token_redefinicao_senha"("trs_hash");

CREATE INDEX "token_redefinicao_senha_usu_id_trs_criado_em_idx"
    ON "token_redefinicao_senha"("usu_id", "trs_criado_em" DESC);

CREATE INDEX "token_redefinicao_senha_trs_expira_em_idx"
    ON "token_redefinicao_senha"("trs_expira_em");

ALTER TABLE "token_redefinicao_senha"
    ADD CONSTRAINT "token_redefinicao_senha_usu_id_fkey"
    FOREIGN KEY ("usu_id") REFERENCES "usuario"("usu_id")
    ON DELETE CASCADE ON UPDATE NO ACTION;
