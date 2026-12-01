CREATE TABLE "item_rateio" (
    "ite_id" INTEGER NOT NULL,
    "usu_id" BIGINT NOT NULL,
    "itr_valor" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "item_rateio_pkey" PRIMARY KEY ("ite_id", "usu_id"),
    CONSTRAINT "item_rateio_ite_id_fkey" FOREIGN KEY ("ite_id") REFERENCES "item"("ite_id") ON DELETE CASCADE ON UPDATE NO ACTION,
    CONSTRAINT "item_rateio_usu_id_fkey" FOREIGN KEY ("usu_id") REFERENCES "usuario"("usu_id") ON DELETE CASCADE ON UPDATE NO ACTION
);

CREATE INDEX "item_rateio_usu_id_idx" ON "item_rateio"("usu_id");
