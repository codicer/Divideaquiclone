const express = require("express");
const router = express.Router();
const chatController = require("../controllers/chat.controller");
const chatGrupoController = require("../controllers/chatGrupo.controller");

// Middleware de autenticação
const autenticar = require("../middlewares/autenticar");

// POST /api/chat - Chat com a IA
router.post("/api/chat", autenticar, chatController.enviarMensagem);

// Mensagens e anexos persistidos das conversas de grupo.
router.get("/grupos/:grupoId/chat/mensagens", autenticar, chatGrupoController.listarMensagens);
router.post("/grupos/:grupoId/chat/mensagens", autenticar, chatGrupoController.enviarMensagem);
router.get("/grupos/:grupoId/chat/mensagens/:mensagemId/arquivo", autenticar, chatGrupoController.baixarArquivo);

module.exports = router;
