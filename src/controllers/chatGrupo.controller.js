const path = require("path");
const prisma = require("../libs/prisma.js");

const LIMITE_ARQUIVO_BYTES = 3 * 1024 * 1024;
const LIMITE_CONTEUDO = 2000;

function obterIds(req, res) {
  const grupoId = Number(req.params.grupoId);
  const usuarioId = req.usuario?.id ?? req.usuario?.sub;

  if (!Number.isInteger(grupoId) || grupoId < 1) {
    res.status(400).json({ erro: "ID do grupo inválido." });
    return null;
  }
  if (!usuarioId || !/^\d+$/.test(String(usuarioId))) {
    res.status(401).json({ erro: "Usuário não autenticado." });
    return null;
  }

  return { grupoId, usuarioId: BigInt(usuarioId) };
}

async function verificarParticipacao(grupoId, usuarioId) {
  return prisma.participar.findFirst({
    where: { gru_id: grupoId, usu_id: usuarioId },
    select: { par_id: true },
  });
}

function formatarMensagem(mensagem) {
  return {
    id: mensagem.cha_id,
    grupoId: mensagem.gru_id,
    conteudo: mensagem.cha_conteudo,
    criadoEm: mensagem.cha_data,
    autor: {
      id: String(mensagem.usuario.usu_id),
      nome: mensagem.usuario.usu_nome,
      foto: mensagem.usuario.usu_foto,
    },
    arquivo: mensagem.cha_arquivo_nome ? {
      nome: mensagem.cha_arquivo_nome,
      tipo: mensagem.cha_arquivo_tipo,
      tamanho: mensagem.cha_arquivo_tamanho,
      url: `/grupos/${mensagem.gru_id}/chat/mensagens/${mensagem.cha_id}/arquivo`,
    } : null,
  };
}

async function listarMensagens(req, res) {
  const ids = obterIds(req, res);
  if (!ids) return;

  try {
    const participacao = await verificarParticipacao(ids.grupoId, ids.usuarioId);
    if (!participacao) return res.status(403).json({ erro: "Você não participa deste grupo." });

    const limiteInformado = Number.parseInt(req.query.limite, 10);
    const limite = Number.isInteger(limiteInformado) ? Math.min(Math.max(limiteInformado, 1), 100) : 80;
    const depoisDe = req.query.depoisDe === undefined ? null : Number.parseInt(req.query.depoisDe, 10);
    if (depoisDe !== null && (!Number.isInteger(depoisDe) || depoisDe < 0)) {
      return res.status(400).json({ erro: "Cursor de mensagens inválido." });
    }

    const mensagens = await prisma.chat_mensagem.findMany({
      where: {
        gru_id: ids.grupoId,
        ...(depoisDe === null ? {} : { cha_id: { gt: depoisDe } }),
      },
      select: {
        cha_id: true,
        gru_id: true,
        cha_conteudo: true,
        cha_data: true,
        cha_arquivo_nome: true,
        cha_arquivo_tipo: true,
        cha_arquivo_tamanho: true,
        usuario: { select: { usu_id: true, usu_nome: true, usu_foto: true } },
      },
      orderBy: { cha_id: depoisDe === null ? "desc" : "asc" },
      take: limite,
    });

    if (depoisDe === null) mensagens.reverse();
    return res.status(200).json(mensagens.map(formatarMensagem));
  } catch (error) {
    console.error("Erro ao listar mensagens do grupo:", error);
    return res.status(500).json({ erro: "Não foi possível carregar as mensagens." });
  }
}

function decodificarArquivo(arquivo) {
  if (arquivo == null) return null;
  if (typeof arquivo !== "object" || typeof arquivo.nome !== "string" || typeof arquivo.dadosBase64 !== "string") {
    throw new Error("O arquivo enviado é inválido.");
  }

  const nome = path.basename(arquivo.nome.replace(/\\/g, "/")).trim().slice(0, 255);
  const tipoRecebido = typeof arquivo.tipo === "string" ? arquivo.tipo.trim() : "";
  const tipo = /^[\w.+-]+\/[\w.+-]+$/.test(tipoRecebido) ? tipoRecebido.slice(0, 150) : "application/octet-stream";
  const base64 = arquivo.dadosBase64;

  if (!nome || !base64 || base64.length > Math.ceil(LIMITE_ARQUIVO_BYTES / 3) * 4 + 8 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(base64)) {
    throw new Error("O arquivo enviado é inválido ou muito grande.");
  }

  const dados = Buffer.from(base64, "base64");
  if (dados.length < 1 || dados.length > LIMITE_ARQUIVO_BYTES || dados.toString("base64") !== base64) {
    throw new Error("O arquivo deve ter no máximo 3 MB.");
  }

  return { nome, tipo, tamanho: dados.length, dados };
}

async function enviarMensagem(req, res) {
  const ids = obterIds(req, res);
  if (!ids) return;

  try {
    const participacao = await verificarParticipacao(ids.grupoId, ids.usuarioId);
    if (!participacao) return res.status(403).json({ erro: "Você não participa deste grupo." });

    const conteudo = typeof req.body?.conteudo === "string" ? req.body.conteudo.trim() : "";
    if (conteudo.length > LIMITE_CONTEUDO) {
      return res.status(400).json({ erro: `A mensagem deve ter até ${LIMITE_CONTEUDO} caracteres.` });
    }

    let arquivo;
    try {
      arquivo = decodificarArquivo(req.body?.arquivo);
    } catch (error) {
      return res.status(400).json({ erro: error.message });
    }
    if (!conteudo && !arquivo) return res.status(400).json({ erro: "Escreva uma mensagem ou anexe um arquivo." });

    const mensagem = await prisma.chat_mensagem.create({
      data: {
        gru_id: ids.grupoId,
        usu_id: ids.usuarioId,
        cha_conteudo: conteudo || null,
        cha_arquivo_nome: arquivo?.nome,
        cha_arquivo_tipo: arquivo?.tipo,
        cha_arquivo_tamanho: arquivo?.tamanho,
        cha_arquivo_dados: arquivo?.dados,
      },
      select: {
        cha_id: true,
        gru_id: true,
        cha_conteudo: true,
        cha_data: true,
        cha_arquivo_nome: true,
        cha_arquivo_tipo: true,
        cha_arquivo_tamanho: true,
        usuario: { select: { usu_id: true, usu_nome: true, usu_foto: true } },
      },
    });

    return res.status(201).json(formatarMensagem(mensagem));
  } catch (error) {
    console.error("Erro ao enviar mensagem do grupo:", error);
    return res.status(500).json({ erro: "Não foi possível enviar a mensagem." });
  }
}

async function baixarArquivo(req, res) {
  const ids = obterIds(req, res);
  if (!ids) return;
  const mensagemId = Number(req.params.mensagemId);
  if (!Number.isInteger(mensagemId) || mensagemId < 1) {
    return res.status(400).json({ erro: "ID da mensagem inválido." });
  }

  try {
    const participacao = await verificarParticipacao(ids.grupoId, ids.usuarioId);
    if (!participacao) return res.status(403).json({ erro: "Você não participa deste grupo." });

    const mensagem = await prisma.chat_mensagem.findFirst({
      where: { cha_id: mensagemId, gru_id: ids.grupoId },
      select: { cha_arquivo_nome: true, cha_arquivo_tipo: true, cha_arquivo_dados: true },
    });
    if (!mensagem?.cha_arquivo_dados || !mensagem.cha_arquivo_nome) {
      return res.status(404).json({ erro: "Arquivo não encontrado." });
    }

    const nomeCodificado = encodeURIComponent(mensagem.cha_arquivo_nome).replace(/['()]/g, escape);
    res.setHeader("Content-Type", mensagem.cha_arquivo_tipo || "application/octet-stream");
    res.setHeader("Content-Length", mensagem.cha_arquivo_dados.length);
    res.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${nomeCodificado}`);
    res.setHeader("X-Content-Type-Options", "nosniff");
    return res.status(200).send(Buffer.from(mensagem.cha_arquivo_dados));
  } catch (error) {
    console.error("Erro ao baixar arquivo do chat:", error);
    return res.status(500).json({ erro: "Não foi possível baixar o arquivo." });
  }
}

module.exports = { listarMensagens, enviarMensagem, baixarArquivo };
