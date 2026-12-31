// Cidades do centro-oeste de Minas até Belo Horizonte, com a posição aproximada do centro de cada uma.
// Serve para sugerir três cidades a partir do GPS, sem mandar a coordenada para lugar nenhum.
// Fora desta área nada é sugerido. Para ampliar, acrescente linhas: [nome, latitude, longitude].
window.peCidades = (function () {
  'use strict';
  const CIDADES = [
    ['Nova Serrana', -19.876, -44.985], ['Divinópolis', -20.139, -44.884], ['Pará de Minas', -19.860, -44.608],
    ['Bom Despacho', -19.736, -45.252], ['Pitangui', -19.683, -44.890], ['São Gonçalo do Pará', -19.983, -44.859],
    ['Perdigão', -19.949, -45.078], ['Araújos', -19.952, -45.167], ['Conceição do Pará', -19.745, -44.894],
    ['Itaúna', -20.075, -44.576], ['Carmo do Cajuru', -20.184, -44.771], ['São Sebastião do Oeste', -20.276, -45.006],
    ['Santo Antônio do Monte', -20.087, -45.294], ['Lagoa da Prata', -20.023, -45.540], ['Formiga', -20.464, -45.426],
    ['Cláudio', -20.444, -44.766], ['Oliveira', -20.696, -44.827], ['Igaratinga', -19.953, -44.706],
    ['Onça de Pitangui', -19.728, -44.806], ['Leandro Ferreira', -19.719, -45.024], ['Martinho Campos', -19.332, -45.237],
    ['Abaeté', -19.156, -45.444], ['Pompéu', -19.224, -45.005], ['Arcos', -20.281, -45.537],
    ['Itapecerica', -20.473, -45.126], ['Luz', -19.801, -45.685], ['Itatiaiuçu', -20.198, -44.421],
    ['Mateus Leme', -19.987, -44.428], ['Juatuba', -19.945, -44.345], ['Florestal', -19.888, -44.432],
    ['Sete Lagoas', -19.466, -44.247], ['Betim', -19.968, -44.198], ['Contagem', -19.932, -44.054],
    ['Belo Horizonte', -19.917, -43.934]
  ];
  const km = (lat1, lon1, lat2, lon2) => Math.hypot(lat2 - lat1, (lon2 - lon1) * Math.cos(lat1 * Math.PI / 180)) * 111.2;

  // as três mais perto; vazio quando a pessoa está longe de todas
  return function provaveis(lat, lon) {
    const perto = CIDADES.map(([nome, a, b]) => ({ nome, km: km(lat, lon, a, b) })).sort((x, y) => x.km - y.km);
    return perto[0].km > 30 ? [] : perto.slice(0, 3).map((c) => c.nome);
  };
})();
