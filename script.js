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
    const nomes = { linkedin: 'LinkedIn', whatsapp: 'WhatsApp', qrcode: 'QR Code', instagram: 'Instagram', facebook: 'Facebook' };
    if (utm) return nomes[utm.toLowerCase()] || utm.charAt(0).toUpperCase() + utm.slice(1);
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
  // Nada vai para o banco sem o "Aceitar" do aviso. Até a escolha, os eventos esperam na fila.
  let consentimento = ler('localStorage', 'pe_consent');
  const fila = [];
  function registrar(evento, extra) {
    if (!gravaNoServidor || consentimento === 'nao') return;
    if (consentimento !== 'sim') { fila.push([evento, extra]); return; }
    fetch(supabaseUrl.replace(/\/$/, '') + '/rest/v1/pagina_eventos', {
      method: 'POST',
      keepalive: true, // o envio termina mesmo se a pessoa sair para o WhatsApp
      headers: {
        apikey: supabaseAnonKey,
        Authorization: 'Bearer ' + supabaseAnonKey,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal'
      },
      body: JSON.stringify({ evento, visitante: id, visita, origem: origem.slice(0, 80), aparelho, codigo: codigo.slice(0, 100), ...extra })
    }).catch(() => { /* a página funciona mesmo sem o registro */ });
  }
  const aviso = $('.aviso');
  if (!consentimento) { aviso.hidden = false; document.body.classList.add('com-aviso'); }
  aviso.querySelectorAll('button').forEach((botao) => botao.addEventListener('click', () => {
    consentimento = botao.value;
    gravar('localStorage', 'pe_consent', consentimento);
    aviso.hidden = true;
    document.body.classList.remove('com-aviso');
    fila.splice(0).forEach(([evento, extra]) => registrar(evento, extra));
  }));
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
  const duracao = (s) => (s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + (s % 60) + ' s');

  // Tempo e quanto a pessoa viu de cada aba, somando todas as visitas neste navegador.
  let tempos = {};
  try { tempos = JSON.parse(ler('localStorage', 'pe_tempo')) || {}; } catch (e) { /* começa do zero */ }
  const porEnviar = {}; // segundos desta visita que ainda não foram para o servidor

  // Quantas vezes cada aba foi aberta, somando todas as visitas neste navegador.
  let ultimaAba = '';
  window.addEventListener('aba', () => {
    const aberta = document.querySelector('.aba:not([hidden])');
    if (!aberta || aberta.dataset.aba === ultimaAba) return;
    ultimaAba = aberta.dataset.aba;
    const item = tempos[ultimaAba] || { s: 0, visto: 0 };
    tempos[ultimaAba] = { ...item, vezes: (Number(item.vezes) || 0) + 1 };
    gravar('localStorage', 'pe_tempo', JSON.stringify(tempos));
    mostrarTempos();
  });

  function contar() {
    if (document.visibilityState !== 'visible') return;
    const aberta = document.querySelector('.aba:not([hidden])');
    if (!aberta) return;
    const area = aberta.dataset.aba;
    const item = tempos[area] || { s: 0, visto: 0 };
    const visto = Math.min(100, Math.round((window.scrollY + window.innerHeight) / document.documentElement.scrollHeight * 100));
    tempos[area] = { ...item, s: (Number(item.s) || 0) + 1, visto: Math.max(Number(item.visto) || 0, visto) };
    porEnviar[area] = (porEnviar[area] || 0) + 1;
    gravar('localStorage', 'pe_tempo', JSON.stringify(tempos));
    mostrarTempos();
  }

  function mostrarTempos() {
    texto('.js-tempo', duracao(Math.floor((Date.now() - inicio) / 1000)));
    const linhas = Array.from(document.querySelectorAll('.areas-vistas li'));
    const segundos = linhas.map((li) => (tempos[li.dataset.area] ? Number(tempos[li.dataset.area].s) || 0 : 0));
    const total = segundos.reduce((soma, s) => soma + s, 0);
    const maior = Math.max(...segundos);
    linhas.forEach((li, i) => {
      const item = tempos[li.dataset.area];
      // barra larga ao fundo = rolagem; barra fina por cima = parte do tempo
      const parte = total ? Math.round(segundos[i] / total * 100) : 0;
      const visto = item ? Number(item.visto) || 0 : 0;
      const vezes = item ? Number(item.vezes) || 1 : 0;
      li.querySelector('b').textContent = item
        ? vezes + (vezes === 1 ? ' vez' : ' vezes') + ' · ' + duracao(segundos[i])
        : 'ainda não abriu';
      li.querySelector('.duas__rolagem').value = visto;
      li.querySelector('.duas__tempo').value = parte;
      li.querySelector('.v-rolagem').textContent = visto + '%';
      li.querySelector('.v-tempo').textContent = parte + '%';
      li.querySelector('.duas').hidden = !item;
      li.classList.toggle('mais', maior > 0 && segundos[i] === maior);
    });
    texto('.js-tempo-total', duracao(total));
  }
  setInterval(contar, 1000);

  // Ao sair ou trocar de aplicativo, manda o tempo de cada aba (se o Supabase estiver ligado).
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'hidden') return;
    Object.keys(porEnviar).forEach((area) => {
      if (!porEnviar[area]) return;
      registrar('tempo_area', { area, segundos: Math.min(porEnviar[area], 86400), visto: tempos[area].visto });
      porEnviar[area] = 0;
    });
  });

  let regiao = '';
  function frase() {
    texto('.js-frase', 'Essa é a sua ' + visita + 'ª visita, pelo ' + aparelho +
      (regiao ? ', na região de ' + regiao : '') + '.');
  }

  let peloGps = false; // depois do GPS, a resposta atrasada do IP não vale mais
  async function buscarRegiao() {
    try {
      const resposta = await fetch('https://get.geojs.io/v1/ip/geo.json', { signal: AbortSignal.timeout(6000) });
      if (!resposta.ok) throw new Error(resposta.status);
      const dados = await resposta.json();
      if (peloGps) return;
      regiao = [dados.city, dados.region].filter(Boolean).join(', ');
      texto('.js-regiao', regiao || 'Não deu para estimar pelo seu IP');
      frase();
      const achou = window.peGlobo.apontar(parseFloat(dados.latitude), parseFloat(dados.longitude), MARGEM_KM);
      texto('.js-globo-legenda', achou
        ? 'Pelo IP, que mostra onde a sua operadora se conecta. Às vezes é a capital.'
        : 'Não deu para marcar a sua região no mapa.');
    } catch (e) {
      if (peloGps) return;
      texto('.js-globo-legenda', 'Não deu para marcar a sua região no mapa.');
      texto('.js-regiao', 'Não deu para consultar agora');
    }
  }

  // O mesmo link alterna entre o planeta inteiro e a região.
  let afastado = false;
  $('.js-ver-globo').addEventListener('click', () => {
    if (!window.peGlobo.focar(afastado)) return;
    afastado = !afastado;
    document.getElementById('globo').classList.toggle('globo--mundo', afastado);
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
    mostrarTempos();
    window.peGlobo.iniciar($('.js-globo'));
    buscarRegiao();
  }
  const aoChegar = new IntersectionObserver(([item]) => {
    if (!item.isIntersecting) return;
    aoChegar.disconnect();
    carregarPainel();
  }, { rootMargin: '0px 0px -25% 0px' });
  aoChegar.observe($('#demo'));

  // "Não é aí?" usa o mesmo pedido de GPS do botão de baixo.
  $('.js-nao-e-ai').addEventListener('click', () => {
    $('.js-gps').scrollIntoView({ block: 'center', behavior: 'smooth' });
    $('.js-gps').click();
  });

  $('.js-gps').addEventListener('click', () => {
    if (!navigator.geolocation) {
      texto('.js-gps-texto', 'Este navegador não informa a localização.');
      return;
    }
    texto('.js-gps-texto', 'Esperando sua permissão…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        peloGps = true;
        texto('.js-gps-texto', 'Latitude ' + coords.latitude.toFixed(5) +
          ', longitude ' + coords.longitude.toFixed(5) + ' (margem de ' + Math.round(coords.accuracy) + ' m).');
        window.peGlobo.apontar(coords.latitude, coords.longitude, coords.accuracy / 1000);
        afastado = false;
        texto('.js-ver-globo', 'Ver no globo');
        document.getElementById('globo').classList.remove('globo--mundo');
        texto('.js-globo-legenda', 'Agora pelo GPS do seu aparelho, com a permissão que você deu.');
        texto('.js-regiao', 'Sua posição, pelo GPS');
        regiao = ''; // a cidade estimada pelo IP deixa de valer
        frase();
        $('.js-nao-e-ai').hidden = true;
        $('#globo').scrollIntoView({ block: 'center', behavior: 'smooth' });
      },
      (erro) => texto('.js-gps-texto', erro.code === 1
        ? 'Sem permissão, fico só com a região aproximada.'
        : 'O aparelho não respondeu a localização. Tente de novo.'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  });

  // Abas: o endereço (#perfil, #rastreamento...) diz qual área aparece.
  (function abas() {
    const nav = $('.pilula');
    const marca = $('.pilula__marca');
    const links = Array.from(nav.querySelectorAll('a'));
    const paineis = Array.from(document.querySelectorAll('.aba'));
    let atual = links[0];
    let apontado = null;
    function mover() {
      const alvo = apontado || atual;
      links.forEach((link) => link.classList.toggle('ativo', link === alvo));
      marca.style.width = alvo.offsetWidth + 'px';
      marca.style.transform = 'translateX(' + alvo.offsetLeft + 'px)';
    }
    function abrir(trocou) {
      const nome = location.hash.slice(1);
      const dentro = nome ? document.getElementById(nome) : null;
      const painel = paineis.find((p) => p.dataset.aba === nome) || (dentro && dentro.closest('.aba'));
      // endereço que não é de área (rodapé, fecho): fica onde está
      if (!painel && nome && trocou) return;
      const aberto = painel || paineis[0];
      paineis.forEach((p) => { p.hidden = p !== aberto; });
      atual = links.find((link) => link.hash === '#' + aberto.dataset.aba);
      links.forEach((link) => (link === atual ? link.setAttribute('aria-current', 'page') : link.removeAttribute('aria-current')));
      mover();
      window.dispatchEvent(new Event('aba'));
      if (dentro && !dentro.matches('.aba')) dentro.scrollIntoView();
      else if (trocou) window.scrollTo({ top: 0, behavior: 'instant' });
      window.dispatchEvent(new Event('scroll'));
    }
    links.forEach((link) => {
      link.addEventListener('pointerenter', () => { apontado = link; mover(); });
      link.addEventListener('focus', () => { apontado = link; mover(); });
      link.addEventListener('blur', () => { apontado = null; mover(); });
    });
    nav.addEventListener('pointerleave', () => { apontado = null; mover(); });
    window.addEventListener('hashchange', () => abrir(true));
    new ResizeObserver(mover).observe(nav);
    document.fonts.ready.then(mover);
    // depois que o resto do script preparar os ouvintes
    setTimeout(() => abrir(false));
  })();

  // Convite do fim de cada aba: depende do que a pessoa já abriu nesta visita.
  (function convites() {
    const PARTES = {
      perfil: { nome: 'Perfil', viu: 'quem eu sou', falta: 'quem está por trás disso', chamada: 'Quer saber quem está por trás disso?' },
      demanda: { nome: 'Demanda', viu: 'como eu gero demanda', falta: 'como eu gero demanda', chamada: 'Falta entender como eu gero demanda.' },
      rastreamento: { nome: 'Rastreamento', viu: 'como eu rastreio', falta: 'como eu transformo dados em informação', chamada: 'Agora, como eu transformo dados em informação?' },
      comercial: { nome: 'Comercial', viu: 'como um lead vira venda', falta: 'como um lead vira venda', chamada: 'Agora vem a venda.' }
    };
    const ordem = Object.keys(PARTES);
    const juntar = (lista) => (lista.length > 1 ? lista.slice(0, -1).join(', ') + ' e ' + lista[lista.length - 1] : lista[0]);
    const botao = (parte, classe, rotulo) => {
      const link = document.createElement('a');
      link.className = 'botao botao--' + classe;
      link.href = '#' + parte;
      link.textContent = rotulo;
      return link;
    };
    // mesmo destino e mesmo registro dos outros botões de WhatsApp
    const chamar = () => {
      const link = botao('', 'claro', 'Mandar mensagem');
      link.href = document.querySelector('.final .js-whats').href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.addEventListener('click', () => {
        gravar('localStorage', 'pe_clicou', '1');
        registrar('clique_whatsapp');
        texto('.js-clicou', 'Sim');
      });
      return link;
    };

    window.addEventListener('aba', () => {
      const aberta = document.querySelector('.aba:not([hidden])');
      const atual = aberta.dataset.aba;
      const vistas = new Set((ler('sessionStorage', 'pe_abas') || '').split(',').filter((p) => PARTES[p]));
      vistas.add(atual);
      gravar('sessionStorage', 'pe_abas', [...vistas].join(','));

      const bloco = aberta.querySelector('.proximo');
      const faltam = ordem.filter((p) => !vistas.has(p));
      // primeiro a parte que vem depois desta; se não houver, a que ficou para trás
      const alvo = faltam.find((p) => ordem.indexOf(p) > ordem.indexOf(atual)) || faltam[0];
      const jaViu = juntar(ordem.filter((p) => vistas.has(p)).map((p) => PARTES[p].viu));
      let titulo, frase;
      if (!alvo) {
        titulo = 'Você viu o caminho inteiro.';
        frase = 'Que tal me mandar uma mensagem e contar o que o seu negócio precisa?';
      } else if (faltam.length === 1) {
        titulo = 'Falta ver ' + PARTES[alvo].falta + '.';
        frase = 'Você já viu ' + jaViu + '.';
      } else {
        titulo = vistas.size === 1 && atual === 'perfil' ? 'Falta ver como eu trabalho' : PARTES[alvo].chamada;
        frase = 'Você já viu ' + jaViu + '.';
      }
      bloco.querySelector('.proximo__passo').textContent = 'Você viu ' + vistas.size + ' de 4 partes';
      bloco.querySelector('h2').textContent = titulo;
      bloco.querySelector('h2 + p').textContent = frase;
      bloco.querySelector('.proximo__botoes').replaceChildren(...(alvo
        ? [botao(alvo, 'claro', 'Próximo: ' + PARTES[alvo].nome)]
        : [chamar(), ...ordem.filter((p) => p !== atual).map((p) => botao(p, 'linha', PARTES[p].nome))]));
    });
  })();

  // As animações presas à rolagem começam quando o bloco passa de 60% da altura da tela,
  // antes mesmo de parar, e terminam um pouco antes de soltar. Devolve de 0 a 1.
  function andamento(trilha, palco, folga) {
    const parada = parseFloat(getComputedStyle(palco).top) || 0;
    const faixa = (trilha.offsetHeight - palco.offsetHeight) * folga;
    const inicio = Math.max(parada, window.innerHeight * 0.6);
    return Math.max(0, Math.min(1, (inicio - trilha.getBoundingClientRect().top) / (inicio - parada + faixa)));
  }
  // Para no meio da tela, sem passar por baixo do menu.
  function centralizar(palco, presa) {
    palco.style.top = '';
    // no máximo 150px: mais que isso abre um buraco entre o título e o celular
    if (presa) palco.style.top = Math.min(150, Math.max(74, (window.innerHeight - palco.offsetHeight) / 2 + 20)) + 'px';
  }

  // Como funciona: a tela fica presa e a rolagem avança um passo por vez.
  // Cada cartão usa 5 trechos (4 passos e uma pausa) antes de o próximo entrar.
  (function passos() {
    const trilha = document.querySelector('.como .trilha');
    const palco = trilha.querySelector('.palco');
    const cartoesPassos = [...trilha.querySelectorAll('.passos li')];
    const itens = cartoesPassos.map((li) => [...li.querySelectorAll('.barra, .no, .anuncio')]);
    const lupa = trilha.querySelector('.lupa');
    const reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let preso = false;
    const alvos = itens.map(() => 0); // passos que a rolagem pede
    const feitos = itens.map(() => 0); // passos já desenhados
    let fila = 0;

    function moverLupa() {
      // a lupa para onde o contato se perde ("Ficou sem resposta")
      const alvo = itens[0][Math.max(0, Math.min(feitos[0], 3) - 1)];
      lupa.style.opacity = feitos[0] ? 1 : 0;
      lupa.style.translate = Math.max(2, alvo.offsetLeft - 44) + 'px ' + (alvo.offsetTop + alvo.offsetHeight / 2 - 17) + 'px';
    }

    // Rolando rápido, os passos entram um atrás do outro; voltando, saem na hora.
    function avancar() {
      fila = 0;
      let falta = false;
      itens.forEach((lista, i) => {
        feitos[i] = preso ? Math.min(alvos[i], feitos[i] + 1) : alvos[i];
        lista.forEach((item, k) => {
          const feito = k < feitos[i];
          // o estouro da implantação acontece só na primeira vez
          if (feito && preso && !item.dataset.visto) { item.dataset.visto = '1'; item.classList.add('novo'); }
          item.classList.toggle('feito', feito);
        });
        falta = falta || feitos[i] < alvos[i];
      });
      moverLupa();
      if (falta) fila = setTimeout(avancar, 180);
    }

    function atualizar() {
      if (!trilha.offsetParent) return;
      // altura de cada trecho por cartão, na mesma proporção do CSS
      const PESOS = [14.7, 11, 22];
      const vh = (trilha.offsetHeight - palco.offsetHeight) / (5 * PESOS[0] + 5 * PESOS[1] + 4 * PESOS[2]);
      let resto = preso ? andamento(trilha, palco, 0.92) * (trilha.offsetHeight - palco.offsetHeight) : Infinity;
      let avanco = 0; // em trechos: 0 a 14
      PESOS.forEach((peso, i) => {
        const trechos = i < 2 ? 5 : 4;
        const parte = Math.max(0, Math.min(trechos, resto / (peso * vh)));
        avanco += parte;
        resto -= trechos * peso * vh;
      });
      if (!preso) avanco = Infinity;
      cartoesPassos.forEach((li, i) => {
        const inicio = i * 5;
        // o primeiro já está no lugar; os outros entram quando o anterior termina
        li.classList.toggle('visto', i === 0 || avanco >= inicio);
        const passo = Math.floor(avanco - inicio - (i === 0 ? 0 : 0.5)) + 1;
        alvos[i] = Math.max(0, Math.min(itens[i].length, passo));
      });
      if (!fila) avancar();
    }

    // Em telas baixas demais o cartão não cabe: a lista fica solta e completa.
    function ajustar() {
      if (!trilha.offsetParent) return; // aba fechada: mede quando abrir
      document.body.classList.toggle('animar', !reduzido);
      const maior = Math.max(...cartoesPassos.map((li) => li.offsetHeight));
      const titulo = palco.querySelector('h2').offsetHeight;
      preso = !reduzido && maior + titulo + 90 <= window.innerHeight;
      document.body.classList.toggle('animar', preso);
      // para no meio da tela, sem passar por baixo do menu
      palco.style.top = preso ? Math.min(150, Math.max(76, (window.innerHeight - palco.offsetHeight) / 2 + 28)) + 'px' : '';
      atualizar();
    }

    window.addEventListener('scroll', atualizar, { passive: true });
    // A barra do navegador no celular muda a altura durante a rolagem: não refaz por isso.
    let medida = [window.innerWidth, window.innerHeight];
    window.addEventListener('resize', () => {
      if (window.innerWidth === medida[0] && Math.abs(window.innerHeight - medida[1]) < 150) return;
      medida = [window.innerWidth, window.innerHeight];
      ajustar();
    });
    document.fonts.ready.then(ajustar);
    window.addEventListener('aba', ajustar);
    ajustar();
  })();

  // Conversa de exemplo: cada trecho de rolagem traz a próxima mensagem.
  (function conversa() {
    const secao = document.querySelector('.conversa');
    const trilha = secao.querySelector('.conversa__trilha');
    const palco = secao.querySelector('.conversa__palco');
    const mensagens = [...secao.querySelectorAll('.msg')];
    const notas = [...secao.querySelectorAll('.nota')];
    const reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Ficha do lead: cada dado aparece quando a conversa chega nele.
    function preencher(total) {
      secao.querySelectorAll('.ficha dd').forEach((dd) => {
        const valores = [...dd.querySelectorAll('span')];
        const atual = valores.filter((v) => total >= Number(v.dataset.em)).pop();
        valores.forEach((v) => v.classList.toggle('atual', v === atual));
      });
    }
    function atualizar() {
      if (!trilha.offsetParent || !secao.classList.contains('presa')) return;
      const avanco = andamento(trilha, palco, 0.92);
      const total = Math.max(1, Math.min(mensagens.length, Math.floor(avanco * mensagens.length) + 1));
      mensagens.forEach((msg, i) => msg.classList.toggle('visivel', i < total));
      preencher(total);
      secao.querySelector('.fone__hora').textContent = mensagens[total - 1].querySelector('small').textContent;
      const ditas = notas.filter((nota) => total >= Number(nota.dataset.em));
      const ultima = [...ditas].sort((a, b) => a.dataset.em - b.dataset.em).pop();
      notas.forEach((nota) => {
        nota.classList.toggle('visivel', ditas.includes(nota));
        nota.classList.toggle('atual', nota === ultima);
      });
    }
    function ajustar() {
      // tela baixa demais para o telefone: a conversa fica solta e completa
      secao.classList.toggle('presa', !reduzido && window.innerHeight >= 520);
      preencher(mensagens.length);
      centralizar(palco, secao.classList.contains('presa'));
      atualizar();
    }
    let largura = window.innerWidth;
    window.addEventListener('resize', () => {
      if (window.innerWidth === largura) return;
      largura = window.innerWidth;
      ajustar();
    });
    window.addEventListener('scroll', atualizar, { passive: true });
    window.addEventListener('aba', ajustar);
    ajustar();
  })();

  // Jornada pela página: a rolagem move a loja dentro do celular, com o dedo rolando e tocando.
  (function jornada() {
    const secao = document.querySelector('.jornada');
    const trilha = secao.querySelector('.jornada__trilha');
    const palco = secao.querySelector('.jornada__palco');
    const passos = [...secao.querySelectorAll('.jornada__passos li')];
    const area = secao.querySelector('.jornada__telas');
    const telas = [...secao.querySelectorAll('.tela')];
    const rolo = secao.querySelector('.lp--rolo');
    const campos = [...secao.querySelectorAll('.lp__campo span')];
    const dedo = secao.querySelector('.dedo');
    const reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const TELA_DO_PASSO = [0, 1, 1, 1, 1, 2, 3];

    function preencher(total) {
      secao.querySelectorAll('.ficha dd').forEach((dd) => {
        const valores = [...dd.querySelectorAll('span')];
        const atual = valores.filter((v) => total >= Number(v.dataset.em)).pop();
        valores.forEach((v) => v.classList.toggle('atual', v === atual));
      });
    }
    function tocar(nome) {
      const alvo = secao.querySelector('[data-toque="' + nome + '"]');
      const caixa = alvo.getBoundingClientRect();
      const base = area.getBoundingClientRect();
      dedo.style.left = (caixa.left - base.left + caixa.width * 0.7) + 'px';
      dedo.style.top = (caixa.top - base.top + caixa.height * 0.5) + 'px';
      dedo.className = 'dedo tocando';
    }
    function atualizar() {
      if (!trilha.offsetParent || !secao.classList.contains('presa')) return;
      const avanco = andamento(trilha, palco, 0.95);
      const posicao = Math.max(0, Math.min(passos.length - 0.01, avanco * passos.length));
      const atual = Math.floor(posicao);
      const fracao = posicao - atual;
      passos.forEach((passo, i) => {
        passo.classList.toggle('feito', i <= atual);
        passo.classList.toggle('atual', i === atual);
      });
      telas.forEach((tela, i) => tela.classList.toggle('atual', i === TELA_DO_PASSO[atual]));
      preencher(atual + 1);

      // a página rola junto, sem saltos, e termina na oferta
      const descida = Math.max(0, Math.min(1, (posicao - 1.2) / 2.4));
      const sobra = Math.max(0, rolo.offsetHeight - area.clientHeight);
      rolo.style.transform = 'translateY(' + (-descida * sobra) + 'px)';
      campos.forEach((campo, i) => campo.classList.toggle('escrito', atual > 5 || (atual === 5 && fracao > i * 0.2)));

      const clicou = atual === 4 && fracao > 0.25;
      secao.querySelector('[data-toque="oferta"]').classList.toggle('lp__botao--clicado', clicou);
      if (atual === 0 && fracao > 0.4) tocar('anuncio');
      else if (atual === 4) tocar('oferta');
      else if (atual === 5 && fracao > 0.65) tocar('comprar');
      else if (atual >= 1 && atual <= 3 && descida < 1) {
        dedo.style.left = '';
        dedo.style.top = '';
        dedo.className = 'dedo rolando';
      } else dedo.className = 'dedo';
    }
    function ajustar() {
      secao.classList.toggle('presa', !reduzido && window.innerHeight >= 520);
      preencher(passos.length);
      centralizar(palco, secao.classList.contains('presa'));
      atualizar();
    }
    let largura = window.innerWidth;
    window.addEventListener('resize', () => {
      if (window.innerWidth === largura) return;
      largura = window.innerWidth;
      ajustar();
    });
    window.addEventListener('scroll', atualizar, { passive: true });
    window.addEventListener('aba', ajustar);
    ajustar();
  })();

  // Comercial: mostra um caminho de venda por vez.
  (function caminhos() {
    const botoes = [...document.querySelectorAll('[data-caminho]')];
    botoes.forEach((botao) => botao.addEventListener('click', () => {
      botoes.forEach((b) => b.setAttribute('aria-pressed', String(b === botao)));
      document.querySelectorAll('[data-painel]').forEach((painel) => {
        painel.hidden = painel.dataset.painel !== botao.dataset.caminho;
      });
      // o caminho que apareceu precisa se medir de novo
      window.dispatchEvent(new Event('aba'));
      window.dispatchEvent(new Event('scroll'));
    }));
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
      // no celular a foto do topo não aparece, então não tem cordão até ela
      if (!cartao.offsetWidth) {
        fios[i].forEach((fio) => fio.setAttribute('d', ''));
        return;
      }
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
      ctx.fillStyle = '#ff6c0a';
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
