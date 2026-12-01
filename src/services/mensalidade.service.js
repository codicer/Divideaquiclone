function hojeSemHorario() {
  const agora = new Date();
  return new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), agora.getUTCDate()));
}

function dataSemHorario(valor, alternativa = hojeSemHorario()) {
  if (!valor) return alternativa;
  if (valor instanceof Date) {
    return new Date(Date.UTC(valor.getUTCFullYear(), valor.getUTCMonth(), valor.getUTCDate()));
  }

  const texto = String(valor);
  if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) return new Date(`${texto}T00:00:00.000Z`);
  const data = new Date(valor);
  if (Number.isNaN(data.getTime())) return alternativa;
  return new Date(Date.UTC(data.getUTCFullYear(), data.getUTCMonth(), data.getUTCDate()));
}

function valorTotalGrupo(grupo) {
  const stream = Array.isArray(grupo.stream) ? grupo.stream[0] : grupo.stream;
  if (stream?.str_valor != null) return Number(stream.str_valor);
  if (grupo.mensalidade?.men_valor != null) return Number(grupo.mensalidade.men_valor);
  return (grupo.item ?? []).reduce((total, item) => total + Number(item.ite_valor || 0), 0);
}

async function garantirMensalidadePendente(
  cliente,
  gruId,
  usuId,
  { menDivisao, vencimento, anexarComoPrincipal = false } = {},
) {
  const grupo = await cliente.grupo.findUnique({
    where: { gru_id: Number(gruId) },
    include: { mensalidade: true, stream: true, item: true },
  });

  if (!grupo) throw new Error("Divisão não encontrada para criar a mensalidade.");

  const total = valorTotalGrupo(grupo);
  if (!Number.isFinite(total) || total < 0) {
    throw new Error("O valor da divisão não é válido para criar a mensalidade.");
  }

  const stream = Array.isArray(grupo.stream) ? grupo.stream[0] : grupo.stream;
  const dataLancamento = hojeSemHorario();
  const vencimentoPadrao = grupo.mensalidade?.men_data_ven ?? stream?.str_dtvencimento ?? dataLancamento;
  const dataVencimento = dataSemHorario(vencimento ?? vencimentoPadrao, dataLancamento);
  const divisao = menDivisao ?? grupo.mensalidade?.men_divisao ?? "Igualitaria";

  const mensalidade = await cliente.mensalidade.upsert({
    where: {
      gru_id_usu_id_men_data_ven: {
        gru_id: Number(gruId),
        usu_id: BigInt(usuId),
        men_data_ven: dataVencimento,
      },
    },
    create: {
      gru_id: Number(gruId),
      men_status_pag: "Pendente",
      men_data_lan: dataLancamento,
      men_valor_pago: 0,
      men_data_ven: dataVencimento,
      men_valor: total,
      men_data_pag: dataLancamento,
      usu_id: BigInt(usuId),
      men_divisao: divisao,
    },
    update: {},
  });

  if (anexarComoPrincipal && grupo.men_id !== mensalidade.men_id) {
    await cliente.grupo.update({
      where: { gru_id: Number(gruId) },
      data: { men_id: mensalidade.men_id },
    });
  }

  return mensalidade;
}

module.exports = {
  garantirMensalidadePendente,
  hojeSemHorario,
  valorTotalGrupo,
};
