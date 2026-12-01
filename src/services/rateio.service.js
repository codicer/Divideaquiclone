function idsOrdenados(participacoes = []) {
  return [...new Set(participacoes.map(({ usu_id }) => String(usu_id)))].sort((a, b) => {
    const idA = BigInt(a);
    const idB = BigInt(b);
    return idA < idB ? -1 : idA > idB ? 1 : 0;
  });
}

function repartirCentavos(totalCentavos, ids) {
  const valores = new Map(ids.map((id) => [id, 0]));
  if (ids.length === 0 || totalCentavos <= 0) return valores;

  const base = Math.floor(totalCentavos / ids.length);
  let restantes = totalCentavos % ids.length;
  ids.forEach((id) => {
    valores.set(id, base + (restantes-- > 0 ? 1 : 0));
  });
  return valores;
}

function calcularRateioGrupo(grupo) {
  const ids = idsOrdenados(grupo.participacoes);
  const valores = new Map(ids.map((id) => [id, 0]));
  if (ids.length === 0) return valores;

  const personalizada = grupo.mensalidade?.men_divisao === "Personalizada";
  const itens = grupo.item ?? [];

  if (!personalizada) {
    const stream = Array.isArray(grupo.stream) ? grupo.stream[0] : grupo.stream;
    const total = stream?.str_valor ?? grupo.mensalidade?.men_valor ?? itens.reduce(
      (soma, item) => soma + Number(item.ite_valor || 0),
      0,
    );
    return repartirCentavos(Math.max(0, Math.round(Number(total) * 100)), ids);
  }

  if (itens.length > 0) {
    const totalItensCentavos = itens.reduce(
      (total, item) => total + Math.max(0, Math.round(Number(item.ite_valor || 0) * 100)),
      0,
    );
    for (const item of itens) {
      const totalCentavos = Math.max(0, Math.round(Number(item.ite_valor || 0) * 100));
      const rateios = item.item_rateio ?? [];

      if (rateios.length > 0) {
        for (const rateio of rateios) {
          const id = String(rateio.usu_id);
          if (valores.has(id)) {
            valores.set(id, valores.get(id) + Math.max(0, Math.round(Number(rateio.itr_valor || 0) * 100)));
          }
        }
        continue;
      }

      let idsDaDespesa = ids;
      if (item.item_usuario?.length > 0) {
        const responsaveis = new Set(item.item_usuario.map(({ usu_id }) => String(usu_id)));
        idsDaDespesa = ids.filter((id) => responsaveis.has(id));
      }
      const parcelas = repartirCentavos(totalCentavos, idsDaDespesa);
      for (const [id, centavos] of parcelas) {
        valores.set(id, valores.get(id) + centavos);
      }
    }
    const totalGrupo = grupo.mensalidade?.men_valor;
    const valorBaseCentavos = totalGrupo == null
      ? 0
      : Math.max(0, Math.round(Number(totalGrupo) * 100) - totalItensCentavos);
    const rateioBase = repartirCentavos(valorBaseCentavos, ids);
    for (const [id, centavos] of rateioBase) {
      valores.set(id, valores.get(id) + centavos);
    }
    return valores;
  }

  const stream = Array.isArray(grupo.stream) ? grupo.stream[0] : grupo.stream;
  const total = stream?.str_valor ?? grupo.mensalidade?.men_valor ?? 0;
  return repartirCentavos(Math.max(0, Math.round(Number(total) * 100)), ids);
}

function normalizarRateios(rateios, participacoes, totalCentavos) {
  const ids = idsOrdenados(participacoes);
  if (!Array.isArray(rateios) || ids.length === 0 || rateios.length !== ids.length) {
    throw new Error("Informe o valor da despesa para cada participante.");
  }

  const membros = new Set(ids);
  const vistos = new Set();
  const resultado = rateios.map((rateio) => {
    const id = String(rateio?.usu_id ?? "");
    const valor = Number(rateio?.valor);
    if (!membros.has(id) || vistos.has(id) || !Number.isFinite(valor) || valor < 0) {
      throw new Error("O rateio contém participante ou valor inválido.");
    }
    vistos.add(id);
    return { usu_id: BigInt(id), itr_valor: Math.round(valor * 100) / 100 };
  });

  const somaCentavos = resultado.reduce((soma, rateio) => soma + Math.round(Number(rateio.itr_valor) * 100), 0);
  if (somaCentavos !== totalCentavos) {
    throw new Error("A soma das parcelas precisa ser igual ao valor da despesa.");
  }

  return resultado;
}

module.exports = { calcularRateioGrupo, normalizarRateios, repartirCentavos, idsOrdenados };
