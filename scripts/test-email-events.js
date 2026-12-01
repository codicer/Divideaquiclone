require("dotenv").config();

const {
  enviarComprovantePagamento,
  enviarEmailBoasVindasDeVolta,
} = require("../src/services/emailEventos.service.js");

async function main() {
  const destinatario = process.argv[2] || process.env.EMAIL_TEST_TO;
  if (!destinatario) {
    throw new Error("Informe o destinatário: node scripts/test-email-events.js email@exemplo.com");
  }

  const erros = [];
  try {
    await enviarComprovantePagamento({
      to: destinatario,
      nome: "Enzo",
      grupo: "Grupo de exemplo",
      valorParcela: 24.99,
      taxaServico: 0.99,
      valorTotal: 25.98,
      formaPagamento: "pix",
      pagamentoId: "TESTE",
      dataPagamento: new Date(),
      testMode: true,
    });
    console.log("Email de comprovante de teste enviado.");
  } catch (error) {
    erros.push(`comprovante: ${error.message}`);
  }

  try {
    await enviarEmailBoasVindasDeVolta({ to: destinatario, nome: "Enzo", testMode: true });
    console.log("Email de retorno de teste enviado.");
  } catch (error) {
    erros.push(`retorno: ${error.message}`);
  }

  if (erros.length) throw new Error(erros.join("; "));
}

main().catch((error) => {
  console.error("Falha no envio de emails de teste:", error.message);
  process.exitCode = 1;
});
