// Globo pontilhado em canvas: gira até o local estimado e mostra a margem em volta.
(function () {
  'use strict';

  const RAD = Math.PI / 180;
  const RAIO_TERRA = 6371; // km
  const ZOOM = 10;
  const DURACAO = 2800;
  const DURACAO_CURTA = 1600;
  const parado = window.matchMedia('(prefers-reduced-motion: reduce)');

  let canvas, ctx, lado, visivel = true;
  let centro = { lat: -10, lon: -40 };
  let girando = true; // giro de espera, até chegar a localização ou a pessoa mexer
  let zoom = 1;
  let alvo = null;    // { lat, lon, km }
  let viagem = null;  // animação em andamento até o alvo

  function projetar(lon, lat, raio) {
    const f = lat * RAD, f0 = centro.lat * RAD, l = (lon - centro.lon) * RAD;
    if (Math.sin(f0) * Math.sin(f) + Math.cos(f0) * Math.cos(f) * Math.cos(l) <= 0) return null;
    return [
      lado / 2 + raio * Math.cos(f) * Math.sin(l),
      lado / 2 - raio * (Math.cos(f0) * Math.sin(f) - Math.sin(f0) * Math.cos(f) * Math.cos(l))
    ];
  }

  // Pontos extras para a visão de perto: um no meio de cada quadrado da grade, o que dobra a densidade.
  // Calculados uma vez só, e desenhados apenas quando o mapa está ampliado.
  let extras = null;
  function calcularExtras(pontos) {
    const linhas = new Map();
    for (let i = 0; i < pontos.length; i += 2) {
      if (!linhas.has(pontos[i + 1])) linhas.set(pontos[i + 1], []);
      linhas.get(pontos[i + 1]).push(pontos[i]);
    }
    const lats = [...linhas.keys()].sort((a, b) => a - b);
    const metade = (lats[1] - lats[0]) / 2;
    const novos = [];
    linhas.forEach((lons, lat) => {
      let passo = Infinity;
      for (let i = 1; i < lons.length; i++) passo = Math.min(passo, lons[i] - lons[i - 1]);
      for (let i = 1; i < lons.length; i++) {
        if (lons[i] - lons[i - 1] < passo * 1.5) novos.push((lons[i] + lons[i - 1]) / 2, lat + metade);
      }
    });
    return novos;
  }

  function pintarPontos(lista, raio, tam) {
    // de perto, descarta o que está fora da tela antes de fazer a conta da projeção
    const alcance = zoom > 6 ? 90 / zoom : 360;
    for (let i = 0; i < lista.length; i += 2) {
      if (Math.abs(lista[i + 1] - centro.lat) > alcance || Math.abs(((lista[i] - centro.lon) % 360 + 540) % 360 - 180) > alcance * 1.6) continue;
      const p = projetar(lista[i], lista[i + 1], raio);
      if (p && p[0] > -tam && p[0] < lado + tam && p[1] > -tam && p[1] < lado + tam) {
        ctx.fillRect(p[0] - tam / 2, p[1] - tam / 2, tam, tam);
      }
    }
  }

  function desenhar(agora) {
    const raio = lado * 0.46 * zoom;
    const { pontos, linhas } = window.PE_TERRA;
    ctx.clearRect(0, 0, lado, lado);

    ctx.beginPath();
    ctx.arc(lado / 2, lado / 2, raio, 0, 2 * Math.PI);
    ctx.fillStyle = '#0c0c0c';
    ctx.fill();
    ctx.strokeStyle = '#383838';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#9a9a9a';
    const tam = Math.min(3, 1.5 * Math.sqrt(zoom));
    pintarPontos(pontos, raio, tam);
    // aparecem aos poucos durante a aproximação
    if (zoom > 3) {
      extras ||= calcularExtras(pontos);
      ctx.globalAlpha = Math.min(1, (zoom - 3) / 5);
      pintarPontos(extras, raio, tam);
      ctx.globalAlpha = 1;
    }

    ctx.strokeStyle = 'rgba(255, 108, 10, .45)';
    ctx.beginPath();
    for (const linha of linhas) {
      let solto = true;
      for (let i = 0; i < linha.length; i += 2) {
        const p = projetar(linha[i], linha[i + 1], raio);
        if (!p) { solto = true; continue; }
        if (solto) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]);
        solto = false;
      }
    }
    ctx.stroke();

    const p = alvo && projetar(alvo.lon, alvo.lat, raio);
    if (!p) return;
    const margem = Math.max(6, raio * alvo.km / RAIO_TERRA);
    ctx.beginPath();
    ctx.arc(p[0], p[1], margem, 0, 2 * Math.PI);
    ctx.fillStyle = 'rgba(255, 108, 10, .18)';
    ctx.fill();
    ctx.strokeStyle = '#ff6c0a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (!parado.matches && !viagem) {
      const pulso = (agora % 1800) / 1800;
      ctx.beginPath();
      ctx.arc(p[0], p[1], margem * (1 + pulso), 0, 2 * Math.PI);
      ctx.strokeStyle = 'rgba(255, 108, 10, ' + (1 - pulso) * 0.6 + ')';
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(p[0], p[1], 4, 0, 2 * Math.PI);
    ctx.fillStyle = '#ff6c0a';
    ctx.fill();
  }

  const suavizar = (v) => v < 0.5 ? 4 * v ** 3 : 1 - (-2 * v + 2) ** 3 / 2;

  // Inclinar o celular balança o globo. A primeira leitura vale como posição de descanso.
  let descanso = null;
  let pendor = { x: 0, y: 0 };
  const balanco = { x: 0, y: 0 };
  function aoInclinar({ beta, gamma }) {
    if (beta === null || gamma === null) return;
    descanso ||= { beta, gamma };
    const limitar = (v) => Math.max(-30, Math.min(30, v));
    pendor = { x: limitar(gamma - descanso.gamma), y: limitar(beta - descanso.beta) };
  }
  function ligarInclinacao() {
    const Sensor = window.DeviceOrientationEvent;
    if (!Sensor || parado.matches) return;
    // Android entrega direto; o iPhone só manda depois de um toque no globo e da permissão
    window.addEventListener('deviceorientation', aoInclinar);
    if (typeof Sensor.requestPermission !== 'function') return;
    canvas.addEventListener('click', () => { Sensor.requestPermission().catch(() => {}); }, { once: true });
  }
  // desenha deslocado pela inclinação sem mexer no centro de verdade
  function desenharInclinado(agora) {
    balanco.x += (pendor.x - balanco.x) * 0.12;
    balanco.y += (pendor.y - balanco.y) * 0.12;
    const base = centro;
    centro = {
      lat: Math.max(-85, Math.min(85, base.lat - balanco.y * 1.2 / zoom)),
      lon: base.lon + balanco.x * 1.2 / zoom
    };
    desenhar(agora);
    centro = base;
  }

  let antes = 0;
  function quadro(agora) {
    const passo = antes ? Math.min(agora - antes, 50) : 0;
    antes = agora;
    if (viagem && viagem.ate) {
      const t = parado.matches ? 1 : Math.min(1, (agora - (viagem.inicio ||= agora)) / DURACAO_CURTA);
      const aproximando = viagem.ate > viagem.zoom;
      // Ao aproximar, primeiro centraliza e depois amplia.
      const mover = suavizar(aproximando ? Math.min(1, t / 0.6) : t);
      const escala = suavizar(aproximando ? Math.max(0, (t - 0.25) / 0.75) : t);
      zoom = viagem.zoom * (viagem.ate / viagem.zoom) ** escala;
      centro = { lat: viagem.lat + viagem.dLat * mover, lon: viagem.lon + viagem.dLon * mover };
      if (t === 1) viagem = null;
    } else if (viagem) {
      const t = parado.matches ? 1 : Math.min(1, (agora - (viagem.inicio ||= agora)) / DURACAO);
      // Primeiro gira, depois aproxima.
      const giro = suavizar(Math.min(1, t / 0.65));
      const perto = suavizar(Math.max(0, (t - 0.45) / 0.55));
      centro = { lat: viagem.lat + viagem.dLat * giro, lon: viagem.lon + viagem.dLon * giro };
      zoom = viagem.zoom + ((viagem.zoomFinal ?? ZOOM) - viagem.zoom) * perto;
      if (t === 1) viagem = null;
    } else if (!alvo && girando && !parado.matches) {
      centro.lon += passo * 0.012;
    }
    if (visivel) desenharInclinado(agora);
    requestAnimationFrame(quadro);
  }

  // Só libera a interação em aparelho que aguenta redesenhar o mapa a cada movimento.
  function aparelhoAguenta() {
    const nucleos = navigator.hardwareConcurrency || 4;
    const memoria = navigator.deviceMemory || 4; // o Safari não informa
    if (nucleos < 4 || memoria < 4 || navigator.connection?.saveData) return false;
    const inicio = performance.now();
    for (let i = 0; i < 3; i++) desenhar(0);
    return (performance.now() - inicio) / 3 < 24; // milissegundos por desenho
  }

  // Um ponteiro arrasta o globo; dois dedos fazem a pinça.
  function liberarInteracao() {
    const dedos = new Map();
    const distancia = () => {
      const [a, b] = [...dedos.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    canvas.classList.add('arrastavel');
    canvas.addEventListener('pointerdown', (e) => {
      dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
      viagem = null;
      girando = false;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      const antes = dedos.get(e.pointerId);
      if (!antes) return;
      const abertura = dedos.size === 2 ? distancia() : 0;
      dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (dedos.size === 2) {
        if (abertura) zoom = Math.max(1, Math.min(ZOOM, zoom * distancia() / abertura));
        return;
      }
      const graus = 1 / (lado * 0.46 * zoom * RAD); // graus por pixel arrastado
      centro.lon -= (e.clientX - antes.x) * graus;
      centro.lat = Math.max(-80, Math.min(80, centro.lat + (e.clientY - antes.y) * graus));
    });
    ['pointerup', 'pointercancel'].forEach((tipo) => canvas.addEventListener(tipo, (e) => dedos.delete(e.pointerId)));
    // Com dois dedos no globo, a página não rola nem amplia junto.
    canvas.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  }

  function medir() {
    lado = canvas.clientWidth;
    const densidade = window.devicePixelRatio || 1;
    canvas.width = canvas.height = lado * densidade;
    ctx.setTransform(densidade, 0, 0, densidade, 0, 0);
  }

  window.peGlobo = {
    iniciar(elemento) {
      canvas = elemento;
      ctx = canvas.getContext('2d');
      if (!ctx || !window.PE_TERRA) return;
      medir();
      new ResizeObserver(medir).observe(canvas);
      new IntersectionObserver(([item]) => { visivel = item.isIntersecting; }).observe(canvas);
      if (aparelhoAguenta()) liberarInteracao();
      ligarInclinacao();
      requestAnimationFrame(quadro);
    },
    // Afasta até o planeta inteiro, com um giro leve, sem tirar a região do foco.
    // false: planeta inteiro. true: de volta à região.
    focar(perto) {
      if (!alvo) return false;
      viagem = {
        ate: perto ? ZOOM : 1, zoom, lat: centro.lat, lon: centro.lon,
        dLat: alvo.lat - centro.lat,
        dLon: ((alvo.lon - centro.lon) % 360 + 540) % 360 - 180
      };
      return true;
    },
    // zoomFinal: para onde o zoom vai ao chegar. Sem informar, usa o zoom de perto (ZOOM), como antes.
    apontar(lat, lon, km, zoomFinal) {
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return false;
      alvo = { lat, lon, km };
      viagem = {
        lat: centro.lat, lon: centro.lon, zoom, zoomFinal,
        dLat: lat - centro.lat,
        dLon: ((lon - centro.lon) % 360 + 540) % 360 - 180 // caminho mais curto
      };
      return true;
    }
  };
})();
