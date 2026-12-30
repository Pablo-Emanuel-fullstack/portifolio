(function () {
  'use strict';

  const NUMERO = '553791317192';
  const MARGEM_KM = 50;
  const $ = (seletor) => document.querySelector(seletor);
  const texto = (seletor, valor) => { $(seletor).textContent = valor; };

  // O armazenamento pode estar bloqueado (modo privado): a página segue sem ele.
  function ler(area, chave) {
    try { return window[area].getItem(chave); } catch (e) { return null; }
  }
  function gravar(area, chave, valor) {
    try { window[area].setItem(chave, valor); } catch (e) { /* segue sem guardar */ }
  }

  // Uma visita por aba aberta: recarregar a página não conta de novo.
  let visita = Number(ler('localStorage', 'pe_visitas')) || 0;
  if (!ler('sessionStorage', 'pe_contada') || !visita) {
    visita += 1;
    gravar('localStorage', 'pe_visitas', visita);
    gravar('sessionStorage', 'pe_contada', '1');
  }

  let id = ler('localStorage', 'pe_id');
  if (!id) {
    id = Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, '0');
    gravar('localStorage', 'pe_id', id);
  }

  function descobrirOrigem() {
    const params = new URLSearchParams(location.search);
    const utm = (params.get('utm_source') || '').replace(/[^\w.-]/g, '').slice(0, 20);
    if (utm) return utm.charAt(0).toUpperCase() + utm.slice(1);
    if (/Instagram/i.test(navigator.userAgent)) return 'Instagram';
    let site = '';
    try { site = new URL(document.referrer).hostname; } catch (e) { /* sem referência */ }
    if (/instagram/i.test(site)) return 'Instagram';
    if (/google/i.test(site)) return 'Google';
    if (/facebook/i.test(site) || params.has('fbclid')) return 'Facebook';
    return site && site !== location.hostname ? site : 'Acesso direto';
  }
  const origem = ler('sessionStorage', 'pe_origem') || descobrirOrigem();
  gravar('sessionStorage', 'pe_origem', origem);

  function descobrirAparelho() {
    const ua = navigator.userAgent;
    if (/iPhone/.test(ua)) return 'iPhone';
    if (/iPad/.test(ua)) return 'iPad';
    if (/Android/.test(ua)) return 'celular ou tablet Android';
    if (/Windows/.test(ua)) return 'computador com Windows';
    if (/Macintosh/.test(ua)) return 'Mac';
    if (/Linux/.test(ua)) return 'computador com Linux';
    return 'aparelho não identificado';
  }
  const aparelho = descobrirAparelho();
  const codigo = origem.slice(0, 2).toUpperCase() + '-V' + visita + '-' + id;

  // Eventos no Supabase (só quando config.js estiver preenchido).
  const { supabaseUrl, supabaseAnonKey } = window.PE_CONFIG || {};
  const gravaNoServidor = Boolean(supabaseUrl && supabaseAnonKey);
  function registrar(evento) {
    if (!gravaNoServidor) return;
    fetch(supabaseUrl.replace(/\/$/, '') + '/rest/v1/pagina_eventos', {
      method: 'POST',
      keepalive: true, // o envio termina mesmo se a pessoa sair para o WhatsApp
      headers: {
        apikey: supabaseAnonKey,
        Authorization: 'Bearer ' + supabaseAnonKey,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal'
      },
      body: JSON.stringify({ evento, visitante: id, visita, origem: origem.slice(0, 80), aparelho, codigo: codigo.slice(0, 100) })
    }).catch(() => { /* a página funciona mesmo sem o registro */ });
  }
  if (gravaNoServidor) {
    texto('.js-privacidade', 'registramos a visita, a origem, o tipo de aparelho e os cliques no WhatsApp, com um código aleatório, sem nome nem localização.');
  }
  if (!ler('sessionStorage', 'pe_registrada')) {
    registrar('visita');
    gravar('sessionStorage', 'pe_registrada', '1');
  }

  // Saudação e mensagem pronta mudam conforme a visita.
  const vez = 'Essa é a sua ' + visita + 'ª vez aqui na página.';
  let saudacao, apoio, mensagem;
  if (visita === 1) {
    saudacao = 'Essa é a sua primeira vez por aqui.';
    apoio = 'Conheça um pouco mais do meu trabalho, ou já me manda sua primeira mensagem.';
    mensagem = 'Opa, Pablo! Conheci sua página agora e quero conversar.';
  } else if (visita <= 3) {
    saudacao = vez;
    apoio = 'Gostou do que viu? Me chama e a gente conversa.';
    mensagem = 'Opa, Pablo! Voltei na sua página e quero tirar uma dúvida.';
  } else if (visita <= 9) {
    saudacao = 'Já vi que você gostou do meu trabalho.';
    apoio = vez + ' Bora ver o que dá para fazer no seu negócio?';
    mensagem = 'Opa, Pablo! Já olhei sua página algumas vezes e quero entender o que dá para fazer no meu negócio.';
  } else {
    saudacao = vez;
    apoio = 'Entre em contato agora. Não deixe para amanhã o que pode ser feito hoje.';
    mensagem = 'Opa, Pablo! Já visitei sua página várias vezes e decidi chamar hoje.';
  }
  texto('.js-saudacao', saudacao);
  texto('.js-saudacao-sub', apoio);

  const link = 'https://wa.me/' + NUMERO + '?text=' + encodeURIComponent(mensagem + ' (ref: ' + codigo + ')');
  document.querySelectorAll('.js-whats').forEach((botao) => {
    botao.href = link;
    botao.addEventListener('click', () => {
      gravar('localStorage', 'pe_clicou', '1');
      registrar('clique_whatsapp');
      texto('.js-clicou', 'Sim');
    });
  });

  // Os botões de WhatsApp do topo e do celular só aparecem depois da demonstração.
  const liberarChamada = () => document.body.classList.add('viu-demo');
  new IntersectionObserver(([item]) => {
    if (!item.isIntersecting && item.boundingClientRect.top < 0) liberarChamada();
  }).observe($('#demo'));

  // Painel "o que eu já sei sobre você"
  const inicio = Date.now();
  let rolagem = 0;
  function medirRolagem() {
    const total = document.documentElement.scrollHeight;
    rolagem = Math.max(rolagem, Math.min(100, Math.round((window.scrollY + window.innerHeight) / total * 100)));
    texto('.js-rolagem', rolagem + '% da página');
  }
  function medirTempo() {
    const s = Math.floor((Date.now() - inicio) / 1000);
    texto('.js-tempo', s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + (s % 60) + ' s');
  }

  let regiao = '';
  function frase() {
    texto('.js-frase', 'Essa é a sua ' + visita + 'ª visita, pelo ' + aparelho +
      (regiao ? ', na região de ' + regiao : '') + '.');
  }

  async function buscarRegiao() {
    try {
      const resposta = await fetch('https://get.geojs.io/v1/ip/geo.json', { signal: AbortSignal.timeout(6000) });
      if (!resposta.ok) throw new Error(resposta.status);
      const dados = await resposta.json();
      regiao = [dados.city, dados.region].filter(Boolean).join(', ');
      texto('.js-regiao', regiao || 'Não deu para estimar pelo seu IP');
      frase();
      const achou = window.peGlobo.apontar(parseFloat(dados.latitude), parseFloat(dados.longitude), MARGEM_KM);
      texto('.js-globo-legenda', achou
        ? 'Região aproximada a partir do seu IP.'
        : 'Não deu para marcar a sua região no mapa.');
    } catch (e) {
      texto('.js-globo-legenda', 'Não deu para marcar a sua região no mapa.');
      texto('.js-regiao', 'Não deu para consultar agora');
    }
  }

  // O mesmo link alterna entre o planeta inteiro e a região.
  let afastado = false;
  $('.js-ver-globo').addEventListener('click', () => {
    if (!window.peGlobo.focar(afastado)) return;
    afastado = !afastado;
    texto('.js-ver-globo', afastado ? 'Ver em foco' : 'Ver no globo');
  });

  // O painel carrega sozinho quando a pessoa chega até ele.
  function carregarPainel() {
    liberarChamada();
    registrar('viu_rastreamento');
    texto('.js-origem', origem);
    texto('.js-aparelho', aparelho);
    texto('.js-visita', visita);
    texto('.js-clicou', ler('localStorage', 'pe_clicou') ? 'Sim' : 'Ainda não');
    texto('.js-codigo', codigo);
    frase();
    medirRolagem();
    medirTempo();
    setInterval(medirTempo, 1000);
    window.peGlobo.iniciar($('.js-globo'));
    buscarRegiao();
  }
  const aoChegar = new IntersectionObserver(([item]) => {
    if (!item.isIntersecting) return;
    aoChegar.disconnect();
    carregarPainel();
  }, { rootMargin: '0px 0px -25% 0px' });
  aoChegar.observe($('#demo'));
  // A rolagem conta desde a chegada, mesmo antes de abrir o painel.
  window.addEventListener('scroll', medirRolagem, { passive: true });

  $('.js-gps').addEventListener('click', () => {
    if (!navigator.geolocation) {
      texto('.js-gps-texto', 'Este navegador não informa a localização.');
      return;
    }
    texto('.js-gps-texto', 'Esperando sua permissão…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        texto('.js-gps-texto', 'Latitude ' + coords.latitude.toFixed(5) +
          ', longitude ' + coords.longitude.toFixed(5) + ' (margem de ' + Math.round(coords.accuracy) + ' m).');
        window.peGlobo.apontar(coords.latitude, coords.longitude, coords.accuracy / 1000);
        afastado = false;
        texto('.js-ver-globo', 'Ver no globo');
        texto('.js-globo-legenda', 'Agora pelo GPS do seu aparelho, com a permissão que você deu.');
      },
      () => texto('.js-gps-texto', 'Sem permissão, fico só com a região aproximada.'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });

  // Menu em pílula: o destaque segue o mouse e, sem ele, marca a seção na tela.
  (function pilula() {
    const nav = $('.pilula');
    const marca = $('.pilula__marca');
    const links = Array.from(nav.querySelectorAll('a'));
    const secoes = links.map((link) => $(link.getAttribute('href')));
    let atual = links[0];
    let apontado = null;
    function mover() {
      const alvo = apontado || atual;
      links.forEach((link) => link.classList.toggle('ativo', link === alvo));
      marca.style.width = alvo.offsetWidth + 'px';
      marca.style.transform = 'translateX(' + alvo.offsetLeft + 'px)';
    }
    function acompanhar() {
      let i = 0;
      secoes.forEach((secao, n) => { if (secao.getBoundingClientRect().top < window.innerHeight * 0.4) i = n; });
      if (links[i] === atual) return;
      atual = links[i];
      mover();
    }
    links.forEach((link) => {
      link.addEventListener('pointerenter', () => { apontado = link; mover(); });
      link.addEventListener('focus', () => { apontado = link; mover(); });
      link.addEventListener('blur', () => { apontado = null; mover(); });
    });
    nav.addEventListener('pointerleave', () => { apontado = null; mover(); });
    window.addEventListener('scroll', acompanhar, { passive: true });
    new ResizeObserver(mover).observe(nav);
    document.fonts.ready.then(mover);
    mover();
  })();

  // Como funciona: cada cartão aparece quando a rolagem chega nele.
  (function passos() {
    const cartoesPassos = document.querySelectorAll('.passos li');
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      cartoesPassos.forEach((item) => item.classList.add('visto'));
      document.querySelectorAll('.passos .barra').forEach((barra) => barra.classList.add('acesa'));
      document.querySelectorAll('.passos .no').forEach((no) => no.classList.add('feito'));
      document.querySelector('.passos .lupa').hidden = true;
      return;
    }
    document.body.classList.add('animar');
    const olho = new IntersectionObserver((itens) => itens.forEach((item) => {
      if (!item.isIntersecting) return;
      item.target.classList.add('visto');
      olho.unobserve(item.target);
    }), { rootMargin: '0px 0px -20% 0px' });
    cartoesPassos.forEach((item) => olho.observe(item));

    const trilha = document.querySelector('.passos');
    const barras = [...trilha.querySelectorAll('.barra')];
    const nos = [...trilha.querySelectorAll('.no')];
    const lupa = trilha.querySelector('.lupa');
    const INICIOS = [0.03, 0.25, 0.47, 0.69]; // fração da rolagem com o cartão parado
    // Quantos passos do cartão já foram alcançados pela rolagem.
    function passoDo(indice) {
      const estilo = getComputedStyle(cartoesPassos[indice]);
      let topo = trilha.getBoundingClientRect().top;
      for (let i = 0; i < indice; i++) {
        topo += cartoesPassos[i].offsetHeight + parseFloat(getComputedStyle(cartoesPassos[i]).marginBottom);
      }
      const avanco = (parseFloat(estilo.top) - topo) / parseFloat(estilo.marginBottom);
      return INICIOS.filter((inicio) => avanco >= inicio).length;
    }
    function diagnosticar() {
      const passo = passoDo(0);
      barras.forEach((barra, i) => barra.classList.toggle('acesa', i < passo));
      const alvo = barras[Math.max(0, passo - 1)];
      lupa.style.opacity = passo ? 1 : 0;
      lupa.style.translate = Math.max(2, alvo.offsetLeft - 44) + 'px ' + (alvo.offsetTop + alvo.offsetHeight / 2 - 17) + 'px';
      const feitos = passoDo(1);
      nos.forEach((no, i) => no.classList.toggle('feito', i < feitos));
    }
    window.addEventListener('scroll', diagnosticar, { passive: true });
    window.addEventListener('resize', diagnosticar);
    diagnosticar();
  })();

  // Órbita, parallax e cordões. Na tela larga os cartões giram em volta da copy.
  const hero = $('.hero');
  const svg = $('.cordoes');
  const cartoes = Array.from(hero.querySelectorAll('.cartao'));
  const telaLarga = window.matchMedia('(min-width: 1200px)');
  const semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)');
  const VOLTA = 90000; // milissegundos por volta completa
  const fios = cartoes.map(() => ['fio', 'luz'].map((classe) => {
    const fio = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    fio.setAttribute('class', classe);
    svg.appendChild(fio);
    return fio;
  }));

  // Curva com cantos cheios: mantém os cartões nas bordas, longe do texto.
  // A tabela de distâncias deixa a velocidade igual nas retas e nos cantos.
  const canto = (v) => Math.sign(v) * Math.abs(v) ** (1 / 3);
  const PASSOS = 720;
  let tabela = null;

  function montarTabela(rx, ry) {
    if (tabela && tabela.rx === rx && tabela.ry === ry) return;
    const pontos = [];
    const distancias = [0];
    for (let i = 0; i <= PASSOS; i++) {
      const t = i / PASSOS * 2 * Math.PI;
      pontos.push({ x: canto(Math.cos(t)) * rx, y: canto(Math.sin(t)) * ry });
      if (i) distancias.push(distancias[i - 1] + Math.hypot(pontos[i].x - pontos[i - 1].x, pontos[i].y - pontos[i - 1].y));
    }
    tabela = { rx, ry, pontos, distancias };
  }

  // fracao: quanto da volta já foi percorrido, de 0 a 1.
  function naCurva(fracao) {
    const { pontos, distancias } = tabela;
    const alvo = (fracao % 1) * distancias[PASSOS];
    let i = 1;
    let fim = PASSOS;
    while (i < fim) {
      const meio = (i + fim) >> 1;
      if (distancias[meio] < alvo) i = meio + 1; else fim = meio;
    }
    const parte = (alvo - distancias[i - 1]) / (distancias[i] - distancias[i - 1] || 1);
    return {
      x: pontos[i - 1].x + (pontos[i].x - pontos[i - 1].x) * parte,
      y: pontos[i - 1].y + (pontos[i].y - pontos[i - 1].y) * parte
    };
  }

  let volta = 0.5; // o cartão da foto começa à esquerda
  let antes = 0;
  let visivel = true;
  let pausado = false;

  // A órbita passa por fora da copy: o raio vertical acompanha a altura dela.
  function posicionar() {
    const ry = $('.hero__copy').offsetHeight / 2 + 140;
    hero.style.minHeight = telaLarga.matches ? 2 * ry + 240 + 'px' : '';
    const base = hero.getBoundingClientRect();
    const meio = { x: base.width / 2, y: base.height / 2 };
    const rx = Math.min(meio.x - 115, 540);

    montarTabela(rx, ry);

    cartoes.forEach((cartao, i) => {
      let fim;
      if (telaLarga.matches) {
        const ponto = naCurva(volta + i / cartoes.length);
        const x = ponto.x;
        const y = ponto.y;
        cartao.style.transform = 'translate(' + x + 'px, ' + y + 'px)';
        fim = { x: meio.x + x, y: meio.y + y };
      } else {
        cartao.style.transform = '';
        const r = cartao.getBoundingClientRect();
        fim = { x: r.left - base.left + r.width / 2, y: r.top - base.top + r.height / 2 };
      }
      const copy = $('.hero__copy');
      const inicio = telaLarga.matches ? meio
        : { x: meio.x, y: copy.offsetTop + copy.offsetHeight };
      const d = 'M' + inicio.x + ' ' + inicio.y + ' Q' + (inicio.x + (fim.x - inicio.x) * 0.3) + ' ' +
        (Math.max(inicio.y, fim.y) + 90) + ' ' + fim.x + ' ' + fim.y;
      fios[i].forEach((fio) => fio.setAttribute('d', d));
    });
  }

  const camadas = Array.from(hero.querySelectorAll('.fundo__camada'));
  function moverFundo() {
    if (semMovimento.matches) return;
    const rolou = Math.max(0, -hero.getBoundingClientRect().top);
    camadas.forEach((camada) => {
      camada.style.transform = 'translateY(' + rolou * camada.dataset.velocidade + 'px)';
    });
  }

  // Chuva de caracteres discreta atrás do topo; fica de fora em aparelho fraco.
  (function chuva() {
    const tela = hero.querySelector('.chuva');
    const ctx = tela.getContext('2d');
    if (!ctx || semMovimento.matches || (navigator.hardwareConcurrency || 4) < 4) return;
    const LETRA = 16;
    const SINAIS = '01<>{}=/;';
    let gotas = [];
    let ultimo = 0;
    function medir() {
      tela.width = tela.clientWidth;
      tela.height = tela.clientHeight;
      gotas = Array.from({ length: Math.ceil(tela.width / (LETRA * 2)) }, () => Math.random() * tela.height / LETRA);
    }
    function pingar(agora) {
      requestAnimationFrame(pingar);
      if (!visivel || agora - ultimo < 90) return;
      ultimo = agora;
      // Apaga aos poucos o que já caiu, mantendo o fundo transparente.
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0, 0, 0, .14)';
      ctx.fillRect(0, 0, tela.width, tela.height);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#8b9dff';
      ctx.font = LETRA - 3 + 'px monospace';
      gotas.forEach((linha, i) => {
        ctx.fillText(SINAIS[Math.floor(Math.random() * SINAIS.length)], i * LETRA * 2, linha * LETRA);
        gotas[i] = linha * LETRA > tela.height && Math.random() > 0.97 ? 0 : linha + 1;
      });
    }
    medir();
    new ResizeObserver(medir).observe(tela);
    requestAnimationFrame(pingar);
  })();

  function quadro(agora) {
    const passo = antes ? Math.min(agora - antes, 50) : 0;
    antes = agora;
    if (visivel) {
      if (telaLarga.matches && !pausado && !semMovimento.matches) volta = (volta + passo / VOLTA) % 1;
      posicionar();
      moverFundo();
    }
    requestAnimationFrame(quadro);
  }

  // Parar o mouse sobre um cartão segura a órbita.
  cartoes.forEach((cartao) => {
    cartao.addEventListener('mouseenter', () => { pausado = true; });
    cartao.addEventListener('mouseleave', () => { pausado = false; });
  });
  new IntersectionObserver(([item]) => { visivel = item.isIntersecting; }).observe(hero);
  posicionar();
  requestAnimationFrame(quadro);
})();
