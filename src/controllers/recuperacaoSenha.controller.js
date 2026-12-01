const { createHash, randomBytes } = require("node:crypto");
const bcrypt = require("bcrypt");
const prisma = require("../libs/prisma.js");
const { enviarEmailRedefinicaoSenha } = require("../services/emailEventos.service.js");

const RESPOSTA_SOLICITACAO = "Se existir uma conta com esse e-mail, enviaremos um link para redefinir sua senha.";
const TEMPO_VALIDADE_MS = 30 * 60 * 1000;
const INTERVALO_REENVIO_MS = 60 * 1000;

function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

function normalizarEmail(valor) {
  return typeof valor === "string" ? valor.trim().toLowerCase() : "";
}

async function solicitarRedefinicao(req, res) {
  const email = normalizarEmail(req.body?.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(200).json({ mensagem: RESPOSTA_SOLICITACAO });
  }

  try {
    const usuario = await prisma.usuario.findUnique({
      where: { usu_email: email },
      select: { usu_id: true, usu_nome: true, usu_email: true },
    });
    if (!usuario) return res.status(200).json({ mensagem: RESPOSTA_SOLICITACAO });

    const agora = new Date();
    const envioRecente = await prisma.token_redefinicao_senha.findFirst({
      where: {
        usu_id: usuario.usu_id,
        trs_criado_em: { gte: new Date(agora.getTime() - INTERVALO_REENVIO_MS) },
      },
      select: { trs_id: true },
    });
    if (envioRecente) return res.status(200).json({ mensagem: RESPOSTA_SOLICITACAO });

    const token = randomBytes(32).toString("base64url");
    const expiraEm = new Date(agora.getTime() + TEMPO_VALIDADE_MS);
    await prisma.$transaction(async (tx) => {
      await tx.token_redefinicao_senha.updateMany({
        where: { usu_id: usuario.usu_id, trs_usado_em: null },
        data: { trs_usado_em: agora },
      });
      await tx.token_redefinicao_senha.create({
        data: {
          usu_id: usuario.usu_id,
          trs_hash: hashToken(token),
          trs_expira_em: expiraEm,
        },
      });
    });

    try {
      await enviarEmailRedefinicaoSenha({
        to: usuario.usu_email,
        nome: usuario.usu_nome,
        token,
        expiraEm,
      });
    } catch (emailError) {
      console.error("Falha ao enviar email de redefinição de senha:", emailError.message);
    }

    return res.status(200).json({ mensagem: RESPOSTA_SOLICITACAO });
  } catch (error) {
    console.error("Erro ao solicitar redefinição de senha:", error.message);
    return res.status(500).json({ erro: "Não foi possível processar a solicitação agora. Tente novamente." });
  }
}

async function redefinirSenha(req, res) {
  const token = typeof req.body?.token === "string" ? req.body.token.trim() : "";
  const senha = typeof req.body?.password === "string" ? req.body.password : "";
  const senhaValida = /^(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&_])[A-Za-z\d@$!%*?&_]{8,72}$/;

  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
    return res.status(400).json({ erro: "Este link é inválido ou expirou. Solicite outro email." });
  }
  if (!senhaValida.test(senha)) {
    return res.status(400).json({ erro: "A senha precisa ter 8 caracteres, uma letra maiúscula, um número e um símbolo (@$!%*?&_)." });
  }

  const tokenHash = hashToken(token);
  const senhaHash = await bcrypt.hash(senha, 10);
  const agora = new Date();

  try {
    await prisma.$transaction(async (tx) => {
      const registro = await tx.token_redefinicao_senha.findUnique({
        where: { trs_hash: tokenHash },
        select: { trs_id: true, usu_id: true, trs_expira_em: true, trs_usado_em: true },
      });
      if (!registro || registro.trs_usado_em || registro.trs_expira_em <= agora) {
        const erro = new Error("RESET_TOKEN_INVALIDO");
        throw erro;
      }

      const tokenConsumido = await tx.token_redefinicao_senha.updateMany({
        where: { trs_id: registro.trs_id, trs_usado_em: null, trs_expira_em: { gt: agora } },
        data: { trs_usado_em: agora },
      });
      if (tokenConsumido.count !== 1) throw new Error("RESET_TOKEN_INVALIDO");

      await tx.usuario.update({
        where: { usu_id: registro.usu_id },
        data: { usu_senha: senhaHash },
      });
      await tx.token_redefinicao_senha.updateMany({
        where: { usu_id: registro.usu_id, trs_id: { not: registro.trs_id }, trs_usado_em: null },
        data: { trs_usado_em: agora },
      });
    });

    return res.status(200).json({ mensagem: "Senha redefinida. Você já pode entrar com a nova senha." });
  } catch (error) {
    if (error.message === "RESET_TOKEN_INVALIDO") {
      return res.status(400).json({ erro: "Este link é inválido ou expirou. Solicite outro email." });
    }
    console.error("Erro ao redefinir senha:", error.message);
    return res.status(500).json({ erro: "Não foi possível redefinir a senha agora. Tente novamente." });
  }
}

module.exports = { solicitarRedefinicao, redefinirSenha };
