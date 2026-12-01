const fs = require("node:fs");
const path = require("node:path");
const prisma = require("../libs/prisma.js");
const { sendEmail } = require("./mailer.js");

const EMAIL_ASSETS = path.join(__dirname, "..", "assets", "email");
const TEMPO_RETORNO_MS = 30 * 24 * 60 * 60 * 1000;

function escaparHtml(valor) {
  return String(valor ?? "").replace(/[&<>"']/g, (caractere) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[caractere]);
}

function formatarBRL(valor) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(valor) || 0);
}

function formatarData(data) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  }).format(data instanceof Date ? data : new Date(data));
}

function layoutEmail({ bannerCid, bannerAlt, conteudo, rodape }) {
  return `<!doctype html>
<html lang="pt-BR">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f2f4f8;font-family:Arial,Helvetica,sans-serif;color:#19213a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f2f4f8;padding:28px 12px;">
    <tr><td align="center">
      <table role="presentation" width="640" cellspacing="0" cellpadding="0" style="width:100%;max-width:640px;overflow:hidden;border-radius:18px;background:#ffffff;box-shadow:0 8px 28px rgba(3,4,94,.12);">
        <tr><td style="padding:0;"><img src="cid:${bannerCid}" alt="${escaparHtml(bannerAlt)}" width="640" style="display:block;width:100%;max-width:640px;height:auto;border:0;"></td></tr>
        <tr><td style="padding:30px 34px 24px;">
          <div style="height:4px;width:58px;border-radius:4px;background:#b8fb3c;margin:0 0 18px;"></div>
          ${conteudo}
        </td></tr>
        <tr><td style="padding:17px 34px;background:#03045e;color:#dce3ff;font-size:12px;line-height:1.6;">${rodape}<br><strong style="color:#b8fb3c;">DivideAqui</strong> · Gerenciamento de Despesas</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function anexoBanner(nome, cid) {
  const extensao = path.extname(nome).toLowerCase();
  return {
    filename: nome,
    contentType: extensao === ".png" ? "image/png" : "image/jpeg",
    cid,
    content: fs.readFileSync(path.join(EMAIL_ASSETS, nome)),
  };
}

async function enviarComprovantePagamento({ to, nome, grupo, valorParcela, taxaServico, valorTotal, formaPagamento, pagamentoId, dataPagamento = new Date(), testMode = false }) {
  const safeName = escaparHtml(nome || "Olá");
  const safeGroup = escaparHtml(grupo || "sua divisão");
  const metodo = formaPagamento === "pix" ? "Pix" : "Cartão";
  const subject = `${testMode ? "[TESTE] " : ""}Comprovante de pagamento · DivideAqui`;
  const receiptId = `DA-${String(pagamentoId).padStart(8, "0")}`;
  const bannerCid = "divideaqui-pagamento-banner";
  const testNotice = testMode
    ? '<p style="margin:18px 0 0;padding:12px 14px;border-radius:9px;background:#fff5d6;color:#735800;font-size:13px;line-height:1.5;"><strong>Mensagem de teste.</strong></p>'
    : "";
  const rows = [
    ["Grupo", safeGroup],
    ["Valor da parcela", formatarBRL(valorParcela)],
    ["Taxa de serviço", formatarBRL(taxaServico)],
    ["Total registrado", formatarBRL(valorTotal)],
    ["Forma de pagamento", metodo],
    ["Data", formatarData(dataPagamento)],
    ["Identificação", receiptId],
  ].map(([label, value]) => `<tr><td style="padding:11px 0;border-bottom:1px solid #e8ebf2;color:#687188;font-size:13px;">${label}</td><td align="right" style="padding:11px 0;border-bottom:1px solid #e8ebf2;color:#17214b;font-size:13px;font-weight:700;">${value}</td></tr>`).join("");
  const html = layoutEmail({
    bannerCid,
    bannerAlt: "Pagamento confirmado com sucesso no DivideAqui",
    conteudo: `<h1 style="margin:0 0 10px;color:#03045e;font-size:24px;line-height:1.25;">Comprovante de pagamento</h1>
      <p style="margin:0 0 22px;color:#505a70;font-size:15px;line-height:1.65;">Olá, ${safeName}! Seu pagamento da divisão <strong style="color:#03045e;">${safeGroup}</strong> foi registrado com sucesso.</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">${rows}</table>
      <p style="margin:20px 0 0;padding:14px 16px;border-radius:10px;background:#f3f8e9;color:#46513b;font-size:12px;line-height:1.6;">Este comprovante registra o pagamento na plataforma DivideAqui. Guarde este e-mail para consultar os detalhes da sua divisão.</p>${testNotice}`,
    rodape: "Este e-mail confirma um registro solicitado na sua conta. Se você não reconhece esta atividade, fale com o suporte do DivideAqui.",
  });
  const text = [
    `Olá, ${nome || ""}! Seu pagamento da divisão ${grupo || ""} foi registrado no DivideAqui.`,
    `Valor da parcela: ${formatarBRL(valorParcela)}`,
    `Taxa de serviço: ${formatarBRL(taxaServico)}`,
    `Total registrado: ${formatarBRL(valorTotal)}`,
    `Forma de pagamento: ${metodo}`,
    `Data: ${formatarData(dataPagamento)}`,
    `Identificação: ${receiptId}`,
    testMode ? "Mensagem de teste." : "",
  ].filter(Boolean).join("\n");
  return sendEmail({ to, subject, text, html, attachments: [anexoBanner("Pagamento.jpg", bannerCid)] });
}

async function enviarEmailBoasVindasDeVolta({ to, nome, testMode = false }) {
  const safeName = escaparHtml(nome || "Olá");
  const bannerCid = "divideaqui-volta-banner";
  return sendEmail({
    to,
    subject: `${testMode ? "[TESTE] " : ""}Que bom ter você de volta ao DivideAqui!`,
    text: `Olá, ${nome || ""}! Que bom ter você de volta ao DivideAqui. Seus grupos e despesas compartilhadas estão esperando por você. Acesse sua conta para continuar organizando tudo com seus grupos.${testMode ? "\n\nEsta é uma mensagem de teste." : ""}`,
    html: layoutEmail({
      bannerCid,
      bannerAlt: "Que bom ter você de volta ao DivideAqui",
      conteudo: `<h1 style="margin:0 0 10px;color:#03045e;font-size:24px;line-height:1.25;">Que bom ter você de volta, ${safeName}!</h1>
        <p style="margin:0;color:#505a70;font-size:15px;line-height:1.7;">Seu espaço para organizar despesas e dividir contas com seus grupos continua aqui. Entre na sua conta e retome de onde parou.</p>
        ${testMode ? '<p style="margin:18px 0 0;padding:12px 14px;border-radius:9px;background:#fff5d6;color:#735800;font-size:13px;"><strong>Mensagem de teste.</strong></p>' : ""}`,
      rodape: "Você recebeu esta mensagem porque sua conta DivideAqui foi acessada novamente.",
    }),
    attachments: [anexoBanner("Devolta.jpg", bannerCid)],
  });
}

async function enviarEmailBoasVindas({ to, nome }) {
  const safeName = escaparHtml(nome || "Olá");
  const bannerCid = "divideaqui-cadastro-banner";
  return sendEmail({
    to,
    subject: "Bem-vindo ao DivideAqui!",
    text: `Olá, ${nome || ""}! Sua conta DivideAqui foi criada. Agora você pode organizar despesas e dividir os custos com seus grupos. Acesse sua conta para começar.`,
    html: layoutEmail({
      bannerCid,
      bannerAlt: "Opa! Que bom ter você por aqui no DivideAqui",
      conteudo: `<h1 style="margin:0 0 10px;color:#03045e;font-size:24px;line-height:1.25;">Bem-vindo ao DivideAqui, ${safeName}!</h1>
        <p style="margin:0;color:#505a70;font-size:15px;line-height:1.7;">Sua conta está pronta. Crie grupos, organize despesas compartilhadas e acompanhe os valores de cada pessoa em um só lugar.</p>
        <p style="margin:20px 0 0;padding:14px 16px;border-radius:10px;background:#f3f8e9;color:#46513b;font-size:13px;line-height:1.6;">Acesse sua conta e comece a dividir sem estresse.</p>`,
      rodape: "Você recebeu esta mensagem porque criou uma conta no DivideAqui.",
    }),
    attachments: [anexoBanner("Devolta.jpg", bannerCid)],
  });
}

async function enviarEmailRedefinicaoSenha({ to, nome, token, expiraEm }) {
  const frontendUrl = process.env.FRONTEND_URL?.trim() || "https://divide-aqui.vercel.app";
  const resetUrl = new URL("/redefinir-senha", frontendUrl);
  resetUrl.searchParams.set("token", token);
  const safeName = escaparHtml(nome || "Olá");
  const safeUrl = escaparHtml(resetUrl.toString());
  const validade = formatarData(expiraEm);
  const bannerCid = "divideaqui-redefinir-banner";
  const html = layoutEmail({
    bannerCid,
    bannerAlt: "Esqueceu sua senha? Redefina e volte a acessar sua conta DivideAqui.",
    conteudo: `<h1 style="margin:0 0 10px;color:#03045e;font-size:24px;line-height:1.25;">Crie uma nova senha</h1>
      <p style="margin:0 0 22px;color:#505a70;font-size:15px;line-height:1.7;">Olá, ${safeName}! Recebemos uma solicitação para redefinir a senha da sua conta.</p>
      <p style="margin:0 0 24px;"><a href="${safeUrl}" style="display:inline-block;padding:14px 24px;border-radius:999px;background:#b8fb3c;color:#03045e;font-size:15px;font-weight:800;text-decoration:none;">Redefinir minha senha</a></p>
      <p style="margin:0 0 12px;color:#626d83;font-size:13px;line-height:1.65;">O link expira em 30 minutos e só pode ser usado uma vez. Se você não solicitou a redefinição, ignore este email; sua senha atual continuará funcionando.</p>
      <p style="margin:0;color:#8a91a1;font-size:11px;line-height:1.6;">Link válido até ${escaparHtml(validade)}.</p>`,
    rodape: "Este link foi solicitado para redefinir a senha da sua conta. Se você não reconhece esta solicitação, ignore este email.",
  });
  const text = `Olá, ${nome || ""}. Recebemos uma solicitação para redefinir sua senha do DivideAqui.\n\nAbra este link para criar uma nova senha (válido por 30 minutos e para uso único):\n${resetUrl.toString()}\n\nSe você não pediu esta alteração, ignore este email.`;
  return sendEmail({
    to,
    subject: "Redefina sua senha do DivideAqui",
    text,
    html,
    attachments: [anexoBanner("Redefinir.png", bannerCid)],
  });
}
async function usuarioVoltouAposInatividade(usuId, client = prisma) {
  try {
    const id = BigInt(usuId);
    const inicioHoje = new Date();
    inicioHoje.setUTCHours(0, 0, 0, 0);
    const acessoHoje = await client.notificacao.findFirst({
      where: { not_user_id: id, not_notificacao_tipo: "WELCOME", not_notificacao_data: { gte: inicioHoje } },
      select: { not_notificacao_id: true },
    });
    if (acessoHoje) return false;

    const ultimoAcesso = await client.notificacao.findFirst({
      where: { not_user_id: id, not_notificacao_tipo: "WELCOME" },
      orderBy: { not_notificacao_data: "desc" },
      select: { not_notificacao_data: true },
    });
    // Contas antigas que nunca registraram uma notificação WELCOME devem ser
    // tratadas como retorno na primeira autenticação Google bem-sucedida.
    if (!ultimoAcesso) return true;
    return Date.now() - ultimoAcesso.not_notificacao_data.getTime() >= TEMPO_RETORNO_MS;
  } catch (error) {
    console.error("Não foi possível verificar retorno do usuário:", error.message);
    return false;
  }
}

module.exports = {
  enviarComprovantePagamento,
  enviarEmailBoasVindasDeVolta,
  enviarEmailBoasVindas,
  enviarEmailRedefinicaoSenha,
  usuarioVoltouAposInatividade,
};
