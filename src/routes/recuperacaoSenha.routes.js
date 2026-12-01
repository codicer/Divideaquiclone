const express = require("express");
const {
  solicitarRedefinicao,
  redefinirSenha,
} = require("../controllers/recuperacaoSenha.controller.js");

const router = express.Router();

router.post("/senha/recuperar", solicitarRedefinicao);
router.post("/senha/redefinir", redefinirSenha);

module.exports = router;
