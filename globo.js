// Globo pontilhado em canvas: gira até o local estimado e mostra a margem em volta.
(function () {
  'use strict';

  const RAD = Math.PI / 180;
  const RAIO_TERRA = 6371; // km
  const ZOOM = 10;
  const DURACAO = 2800;
  const GIRO = 14; // graus para cada lado depois de afastar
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

  function desenhar(agora) {
    const raio = lado * 0.46 * zoom;
    const { pontos, linhas } = window.PE_TERRA;
    ctx.clearRect(0, 0, lado, lado);

    ctx.beginPath();
    ctx.arc(lado / 2, lado / 2, raio, 0, 2 * Math.PI);
    ctx.fillStyle = '#0f0e0d';
    ctx.fill();
    ctx.strokeStyle = '#4a433b';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#8a8178';
    const tam = Math.min(3, 1.5 * Math.sqrt(zoom));
    for (let i = 0; i < pontos.length; i += 2) {
      const p = projetar(pontos[i], pontos[i + 1], raio);
      if (p) ctx.fillRect(p[0] - tam / 2, p[1] - tam / 2, tam, tam);
    }

    ctx.strokeStyle = 'rgba(183, 156, 126, .75)';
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
    ctx.fillStyle = 'rgba(74, 222, 128, .18)';
    ctx.fill();
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (!parado.matches && !viagem) {
      const pulso = (agora % 1800) / 1800;
      ctx.beginPath();
      ctx.arc(p[0], p[1], margem * (1 + pulso), 0, 2 * Math.PI);
      ctx.strokeStyle = 'rgba(74, 222, 128, ' + (1 - pulso) * 0.6 + ')';
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(p[0], p[1], 4, 0, 2 * Math.PI);
    ctx.fillStyle = '#4ade80';
    ctx.fill();
  }

  const suavizar = (v) => v < 0.5 ? 4 * v ** 3 : 1 - (-2 * v + 2) ** 3 / 2;

  let antes = 0;
  function quadro(agora) {
    const passo = antes ? Math.min(agora - antes, 50) : 0;
    antes = agora;
    if (viagem && viagem.afastando) {
      const t = parado.matches ? 1 : Math.min(1, (agora - (viagem.inicio ||= agora)) / DURACAO);
      // Primeiro afasta até o planeta, em ritmo proporcional ao zoom; o giro só entra com o mapa longe.
      const k = suavizar(Math.min(1, t / 0.6));
      zoom = viagem.zoom * (1 / viagem.zoom) ** k;
      const balanco = Math.sin(2 * Math.PI * suavizar(Math.max(0, (t - 0.55) / 0.45))) * GIRO;
      centro = { lat: viagem.lat + viagem.dLat * k, lon: viagem.lon + viagem.dLon * k + balanco };
      if (t === 1) viagem = null;
    } else if (viagem) {
      const t = parado.matches ? 1 : Math.min(1, (agora - (viagem.inicio ||= agora)) / DURACAO);
      // Primeiro gira, depois aproxima.
      const giro = suavizar(Math.min(1, t / 0.65));
      const perto = suavizar(Math.max(0, (t - 0.45) / 0.55));
      centro = { lat: viagem.lat + viagem.dLat * giro, lon: viagem.lon + viagem.dLon * giro };
      zoom = viagem.zoom + (ZOOM - viagem.zoom) * perto;
      if (t === 1) viagem = null;
    } else if (!alvo && girando && !parado.matches) {
      centro.lon += passo * 0.012;
    }
    if (visivel) desenhar(agora);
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

  function liberarInteracao(controles) {
    let ultimo = null;
    canvas.classList.add('arrastavel');
    controles.hidden = false;
    canvas.addEventListener('pointerdown', (e) => {
      ultimo = { x: e.clientX, y: e.clientY };
      viagem = null;
      girando = false;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!ultimo) return;
      const graus = 1 / (lado * 0.46 * zoom * RAD); // graus por pixel arrastado
      centro.lon -= (e.clientX - ultimo.x) * graus;
      centro.lat = Math.max(-80, Math.min(80, centro.lat + (e.clientY - ultimo.y) * graus));
      ultimo = { x: e.clientX, y: e.clientY };
    });
    ['pointerup', 'pointercancel'].forEach((tipo) => canvas.addEventListener(tipo, () => { ultimo = null; }));
    controles.addEventListener('click', (e) => {
      const fator = Number(e.target.dataset.zoom);
      if (!fator) return;
      viagem = null;
      zoom = Math.max(1, Math.min(ZOOM, zoom * fator));
    });
  }

  function medir() {
    lado = canvas.clientWidth;
    const densidade = window.devicePixelRatio || 1;
    canvas.width = canvas.height = lado * densidade;
    ctx.setTransform(densidade, 0, 0, densidade, 0, 0);
  }

  window.peGlobo = {
    iniciar(elemento, controles) {
      canvas = elemento;
      ctx = canvas.getContext('2d');
      if (!ctx || !window.PE_TERRA) return;
      medir();
      new ResizeObserver(medir).observe(canvas);
      new IntersectionObserver(([item]) => { visivel = item.isIntersecting; }).observe(canvas);
      if (aparelhoAguenta()) liberarInteracao(controles);
      requestAnimationFrame(quadro);
    },
    // Afasta até o planeta inteiro, com um giro leve, sem tirar a região do foco.
    afastar() {
      if (!alvo) return;
      viagem = {
        afastando: true, zoom, lat: centro.lat, lon: centro.lon,
        dLat: alvo.lat - centro.lat,
        dLon: ((alvo.lon - centro.lon) % 360 + 540) % 360 - 180
      };
    },
    apontar(lat, lon, km) {
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return false;
      alvo = { lat, lon, km };
      viagem = {
        lat: centro.lat, lon: centro.lon, zoom,
        dLat: lat - centro.lat,
        dLon: ((lon - centro.lon) % 360 + 540) % 360 - 180 // caminho mais curto
      };
      return true;
    }
  };
})();
