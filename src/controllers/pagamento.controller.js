const prisma = require("../libs/prisma.js");
const {
  garantirMensalidadePendente,
  hojeSemHorario,
  valorTotalGrupo,
} = require("../services/mensalidade.service.js");
const { enviarComprovantePagamento } = require("../services/emailEventos.service.js");
const { calcularRateioGrupo } = require("../services/rateio.service.js");

const TAXA_SERVICO_CENTAVOS = 99;

async function registrarPagamento(req, res) {
  const grupoId = Number(req.params.id);
  const usuarioIdTexto = req.usuario?.id ?? req.usuario?.sub;
  const formaPagamento = req.body?.formaPagamento;

  if (!Number.isSafeInteger(grupoId) || grupoId < 1) {
    return res.status(400).json({ erro: "ID da divisão inválido." });
  }
  if (!usuarioIdTexto || !/^\d+$/.test(String(usuarioIdTexto))) {
    return res.status(401).json({ erro: "Usuário não autenticado." });
  }
  if (!["pix", "cartao"].includes(formaPagamento)) {
    return res.status(400).json({ erro: "Escolha uma forma de pagamento válida." });
  }

  try {
    const usuarioId = BigInt(usuarioIdTexto);
    const resultado = await prisma.$transaction(async (tx) => {
      const grupo = await tx.grupo.findUnique({
        where: { gru_id: grupoId },
        include: {
          mensalidade: true,
          stream: true,
          item: {
            include: {
              item_usuario: { select: { usu_id: true } },
              item_rateio: true,
            },
          },
          participacoes: { select: { usu_id: true } },
        },
      });

      if (!grupo) {
        const erro = new Error("Divisão não encontrada.");
        erro.statusCode = 404;
        throw erro;
      }

      if (!grupo.participacoes.some((participacao) => BigInt(participacao.usu_id) === usuarioId)) {
        const erro = new Error("Você precisa participar da divisão para registrar um pagamento.");
        erro.statusCode = 403;
        throw erro;
      }

      const total = valorTotalGrupo(grupo);
      if (!Number.isFinite(total) || total <= 0) {
        const erro = new Error("A divisão não tem um valor válido para pagamento.");
        erro.statusCode = 400;
        throw erro;
      }

      const mensalidade = await garantirMensalidadePendente(tx, grupoId, usuarioId);
      if (mensalidade.men_status_pag.toLowerCase() === "pago") {
        return {
          jaPago: true,
          valorPago: Number(mensalidade.men_valor_pago),
          menId: mensalidade.men_id,
        };
      }

      const valoresRateados = calcularRateioGrupo(grupo);
      const parcelaCentavos = valoresRateados.get(String(usuarioId)) ?? 0;
      if (parcelaCentavos === null) {
        const erro = new Error("Não foi possível calcular a parcela deste participante.");
        erro.statusCode = 400;
        throw erro;
      }

      const pagamentosAnteriores = await tx.mensalidade.findMany({
        where: { gru_id: grupoId, usu_id: usuarioId, men_status_pag: "Pago" },
        select: { men_valor_pago: true },
      });
      const principalJaPagoCentavos = pagamentosAnteriores.reduce((soma, pagamento) => {
        const totalPagoCentavos = Math.round(Number(pagamento.men_valor_pago) * 100);
        return soma + Math.max(0, totalPagoCentavos - TAXA_SERVICO_CENTAVOS);
      }, 0);
      const valorPendenteCentavos = Math.max(0, parcelaCentavos - principalJaPagoCentavos);
      if (valorPendenteCentavos === 0) {
        const erro = new Error("Nao ha valor pendente para esta divisao.");
        erro.statusCode = 400;
        throw erro;
      }

      const valorPagoCentavos = valorPendenteCentavos + TAXA_SERVICO_CENTAVOS;
      const pagamentoAtualizado = await tx.mensalidade.update({
        where: { men_id: mensalidade.men_id },
        data: {
          men_status_pag: "Pago",
          men_valor_pago: valorPagoCentavos / 100,
          men_data_pag: hojeSemHorario(),
        },
      });

      return {
        jaPago: false,
        valorPago: Number(pagamentoAtualizado.men_valor_pago),
        menId: pagamentoAtualizado.men_id,
      };
    });

    if (!resultado.jaPago) {
      try {
        const usuario = await prisma.usuario.findUnique({
          where: { usu_id: usuarioId },
          select: { usu_nome: true, usu_email: true },
        });
        if (usuario?.usu_email) {
          const grupo = await prisma.grupo.findUnique({
            where: { gru_id: grupoId },
            select: { gru_nome: true },
          });
          const taxaServico = TAXA_SERVICO_CENTAVOS / 100;
          await enviarComprovantePagamento({
            to: usuario.usu_email,
            nome: usuario.usu_nome,
            grupo: grupo?.gru_nome,
            valorParcela: Math.max(0, resultado.valorPago - taxaServico),
            taxaServico,
            valorTotal: resultado.valorPago,
            formaPagamento,
            pagamentoId: resultado.menId,
            dataPagamento: new Date(),
          });
        }
      } catch (emailError) {
        console.error("Pagamento registrado, mas o comprovante por email falhou:", emailError.message);
      }
    }

    return res.status(200).json({
      mensagem: resultado.jaPago
        ? "Este pagamento já estava registrado."
        : "O registro de pagamento foi atualizado na divisão.",
      pagamento: {
        men_id: resultado.menId,
        men_status_pag: "Pago",
        men_valor_pago: resultado.valorPago,
        taxa_servico: TAXA_SERVICO_CENTAVOS / 100,
        forma_pagamento: formaPagamento,
      },
    });
  } catch (error) {
    console.error("Erro ao registrar pagamento:", error);
    return res.status(error.statusCode || 500).json({
      erro: error.statusCode ? error.message : "Não foi possível registrar o pagamento.",
    });
  }
}

module.exports = { registrarPagamento };
