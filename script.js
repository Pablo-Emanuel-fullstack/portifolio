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
  // Consentimento: sem o "Aceitar" nada é contado, consultado nem guardado, só a própria escolha.
  const TEXTO_VERSAO = '2027-01-01b'; // mudou o texto da tela de consentimento? mude aqui e ela pergunta de novo
  function lerEscolha() {
    let guardada = null;
    try { guardada = JSON.parse(ler('localStorage', 'pe_consent')); } catch (e) { /* formato antigo */ }
    // sem armazenamento (modo privado), a escolha viaja no histórico da própria aba
    guardada = guardada || (history.state && history.state.consentimento);
    return guardada && guardada.versao === TEXTO_VERSAO ? guardada.escolha : null;
  }
  const escolha = lerEscolha();
  const aceitou = escolha === 'sim';
  const DO_RASTREIO = ['pe_visitas', 'pe_id', 'pe_clicou', 'pe_tempo', 'pe_contada', 'pe_origem', 'pe_registrada', 'pe_primeira', 'pe_ultima', 'pe_anterior', 'pe_inicio', 'pe_aba_atual', 'pe_feed', 'pe_campanha', 'pe_blocos', 'pe_trajeto', 'pe_chegou', 'pe_decidiu', 'pe_carga'];
  function apagarRastreio() {
    DO_RASTREIO.forEach((chave) => {
      try { localStorage.removeItem(chave); sessionStorage.removeItem(chave); } catch (e) { /* nada guardado */ }
    });
  }
  if (!aceitou) apagarRastreio();

  function gravar(area, chave, valor) {
    if (!aceitou && DO_RASTREIO.includes(chave)) return;
    try { window[area].setItem(chave, valor); } catch (e) { /* segue sem guardar */ }
  }

  // Uma visita por aba aberta: recarregar a página não conta de novo.
  let visita = Number(ler('localStorage', 'pe_visitas')) || 0;
  const agora = Date.now();
  // quem já tinha visitas antes deste registro passa a ter a data de hoje como a mais antiga conhecida
  const primeira = Number(ler('localStorage', 'pe_primeira')) || agora;
  if (!ler('sessionStorage', 'pe_contada') || !visita) {
    visita += 1;
    // "última visita" é a anterior a esta: guardo à parte antes de marcar a de agora
    gravar('sessionStorage', 'pe_anterior', ler('localStorage', 'pe_ultima') || '');
    gravar('sessionStorage', 'pe_inicio', agora);
    gravar('localStorage', 'pe_primeira', primeira);
    gravar('localStorage', 'pe_ultima', agora);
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
    // dentro dos aplicativos, o próprio navegador se identifica
    const ua = navigator.userAgent;
    const apps = [[/Instagram/i, 'Instagram'], [/FBAN|FBAV/, 'Facebook'], [/LinkedInApp/i, 'LinkedIn'], [/musical_ly|TikTok/i, 'TikTok']];
    const app = apps.find(([regra]) => regra.test(ua));
    if (app) return app[1];
    let de = null;
    try { de = new URL(document.referrer); } catch (e) { /* sem referência */ }
    if (de && de.hostname === location.hostname) return de.pathname.startsWith('/bio') ? 'Meu link da bio' : 'Acesso direto';
    const site = de ? de.hostname.replace(/^www\./, '') : '';
    const sites = [[/(^|\.)instagram\.com$/, 'Instagram'], [/(^|\.)google\./, 'Google'], [/(^|\.)facebook\.com$/, 'Facebook'],
      [/(^|\.)(linkedin\.com|lnkd\.in)$/, 'LinkedIn'], [/(^|\.)github\.com$/, 'GitHub'], [/(^|\.)(wa\.me|whatsapp\.com)$/, 'WhatsApp'],
      [/(^|\.)tiktok\.com$/, 'TikTok'], [/(^|\.)(youtube\.com|youtu\.be)$/, 'YouTube'], [/^(t\.co|x\.com|twitter\.com)$/, 'X (Twitter)'],
      [/(^|\.)bing\.com$/, 'Bing']];
    const conhecido = sites.find(([regra]) => regra.test(site));
    if (conhecido) return conhecido[1];
    if (params.has('fbclid')) return 'Facebook';
    return site || 'Acesso direto';
  }
  const origem = ler('sessionStorage', 'pe_origem') || descobrirOrigem();
  gravar('sessionStorage', 'pe_origem', origem);

  // Campanha e identificadores de clique que vieram no endereço. Ficam com a visita.
  function descobrirCampanha() {
    const params = new URLSearchParams(location.search);
    const limpo = (nome) => (params.get(nome) || '').replace(/[^\w .+-]/g, '').slice(0, 60);
    const dados = {};
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach((nome) => {
      if (limpo(nome)) dados[nome] = limpo(nome);
    });
    ['fbclid', 'gclid', 'ttclid'].forEach((nome) => {
      if (params.get(nome)) dados[nome] = params.get(nome).replace(/[^\w.-]/g, '').slice(0, 200);
    });
    return dados;
  }
  let campanha = null;
  try { campanha = JSON.parse(ler('sessionStorage', 'pe_campanha')); } catch (e) { /* nada guardado */ }
  if (!campanha) campanha = descobrirCampanha();
  gravar('sessionStorage', 'pe_campanha', JSON.stringify(campanha));
  function detalheDaOrigem() {
    const nomes = { utm_campaign: 'campanha', utm_medium: 'meio', utm_content: 'anúncio', utm_term: 'termo' };
    const cliques = { fbclid: 'clique da Meta', gclid: 'clique do Google', ttclid: 'clique do TikTok' };
    return [
      ...Object.keys(nomes).filter((k) => campanha[k]).map((k) => nomes[k] + ' ' + campanha[k]),
      ...Object.keys(cliques).filter((k) => campanha[k]).map((k) => cliques[k])
    ].join(' · ');
  }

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
  // Os mesmos eventos ficam na dataLayer, prontos para o GTM (que ainda não está instalado).
  function registrar(evento, extra, soTag) {
    if (!aceitou) return;
    (window.dataLayer = window.dataLayer || []).push({ event: 'pe_' + evento, ...extra });
    if (soTag || !gravaNoServidor) return;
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
  if (aceitou && !ler('sessionStorage', 'pe_registrada')) {
    registrar('visita', {}, false);
    // o GTM e os pixels, quando entrarem, leem a campanha daqui
    registrar('campanha', campanha, true);
    gravar('sessionStorage', 'pe_registrada', '1');
  }

  // Tela de consentimento: aparece antes de tudo e volta quando a pessoa toca numa área trancada.
  const portao = $('.portao');
  const perguntar = () => { if (!portao.open) portao.showModal(); };
  function escolher(nova) {
    const registro = { escolha: nova, quando: new Date().toISOString(), versao: TEXTO_VERSAO };
    try { history.replaceState({ consentimento: registro }, ''); } catch (e) { /* segue */ }
    try { localStorage.setItem('pe_consent', JSON.stringify(registro)); } catch (e) { /* fica no histórico */ }
    if (nova === 'sim' && nova !== escolha) {
      // o recarregamento perde de onde a pessoa veio e quanto a primeira abertura levou
      try {
        sessionStorage.setItem('pe_origem', origem);
        const carga = medirCarga();
        if (carga) sessionStorage.setItem('pe_carga', JSON.stringify(carga));
      } catch (e) { /* segue sem isso */ }
    }
    if (nova === escolha) portao.close();
    else location.reload(); // recomeça já valendo a escolha
  }
  portao.querySelectorAll('button').forEach((botao) => botao.addEventListener('click', () => escolher(botao.value)));
  // Esc não vale como resposta
  portao.addEventListener('cancel', (evento) => evento.preventDefault());
  portao.addEventListener('close', () => { if (!lerEscolha()) perguntar(); });
  $('.js-rever').addEventListener('click', perguntar);
  if (!escolha) perguntar();
  document.body.classList.toggle('sem-rastreio', !aceitou);
  if (!aceitou) texto('.js-selo', 'Rastreamento desligado');

  // Trajeto: o que veio da bio no endereço, a chegada aqui e o que a pessoa abre depois.
  const PASSOS = {
    bio: 'Passou pelo meu link da bio', github: 'Abriu meu GitHub', linkedin: 'Abriu meu LinkedIn',
    whatsapp: 'Tocou no WhatsApp', pagina: 'Entrou na minha página'
  };
  let trajeto = [];
  // a bio fica no mesmo endereço e escreve na mesma lista: sempre releio antes de mexer
  function lerTrajeto() {
    try { trajeto = JSON.parse(ler('localStorage', 'pe_trajeto')) || []; } catch (e) { trajeto = []; }
  }
  function passo(nome) {
    lerTrajeto();
    if (trajeto[trajeto.length - 1] !== nome) {
      trajeto = trajeto.concat(nome).slice(-5);
      gravar('localStorage', 'pe_trajeto', JSON.stringify(trajeto));
    }
    mostrarTrajeto();
  }
  function mostrarTrajeto() {
    $('.trajeto ol').replaceChildren(...trajeto.filter((p) => PASSOS.hasOwnProperty(p)).map((p) => {
      const li = document.createElement('li');
      li.textContent = PASSOS[p];
      li.dataset.curto = { bio: 'Bio', github: 'GitHub', linkedin: 'LinkedIn', whatsapp: 'WhatsApp', pagina: 'Página' }[p];
      return li;
    }));
  }
  if (aceitou) {
    lerTrajeto();
    if (!ler('sessionStorage', 'pe_chegou')) {
      const daBio = (new URLSearchParams(location.search).get('trajeto') || '').split('.')
        .filter((p) => p !== 'pagina' && PASSOS.hasOwnProperty(p));
      if (daBio.length) gravar('localStorage', 'pe_trajeto', JSON.stringify(trajeto.concat(daBio).slice(-5)));
      gravar('sessionStorage', 'pe_chegou', '1');
      passo('pagina');
    }
    mostrarTrajeto();
    window.addEventListener('storage', (evento) => {
      if (evento.key !== 'pe_trajeto') return;
      lerTrajeto();
      mostrarTrajeto();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      lerTrajeto();
      if (trajeto[trajeto.length - 1] === 'bio') passo('pagina');
      else mostrarTrajeto();
    });
    document.addEventListener('click', (evento) => {
      const link = evento.target.closest('a[href]');
      if (!link) return;
      const achou = [['wa.me', 'whatsapp'], ['github.com', 'github'], ['linkedin.com', 'linkedin']]
        .find(([dominio]) => link.hostname === dominio || link.hostname.endsWith('.' + dominio));
      if (achou) passo(achou[1]);
    });
  }

  // Tempo de abertura da primeira carga desta aba. Demora só é comentada quando o navegador
  // mostra que a internet está lenta; se a causa puder ser a página, não digo nada.
  function medirCarga() {
    const [nav] = performance.getEntriesByType('navigation');
    if (!nav || !nav.loadEventStart) return null;
    const rede = navigator.connection;
    const lenta = !!rede && ((rede.effectiveType && rede.effectiveType !== '4g') || rede.rtt >= 400 || (rede.downlink > 0 && rede.downlink < 1.5));
    return { ms: Math.round(nav.loadEventStart), lenta };
  }
  function mostrarCarga() {
    let carga = null;
    try { carga = JSON.parse(sessionStorage.getItem('pe_carga')); } catch (e) { /* mede de novo */ }
    if (!carga) {
      carga = medirCarga();
      if (!carga) return;
      gravar('sessionStorage', 'pe_carga', JSON.stringify(carga));
    }
    const segundos = (carga.ms / 1000).toFixed(1).replace('.', ',') + ' s';
    const frase = carga.ms <= 3000 ? 'Página aberta em ' + segundos
      : carga.lenta ? 'Abriu em ' + segundos + ': a sua internet está lenta agora' : '';
    $('.js-carga').textContent = frase;
  }
  if (document.readyState === 'complete') mostrarCarga();
  else window.addEventListener('load', () => setTimeout(mostrarCarga, 0));

  // O que o aparelho não informa some da ficha, em vez de aparecer como falha.
  (function esconderVazios() {
    const vazios = ['', 'não detectado', 'consultando…'];
    const valores = [...document.querySelectorAll('#guia-dossie dd')];
    const conferir = () => valores.forEach((dd) => {
      const semDado = vazios.includes(dd.textContent.trim());
      if (dd.parentElement.hidden !== semDado) dd.parentElement.hidden = semDado;
    });
    new MutationObserver(conferir).observe($('#guia-dossie'), { childList: true, subtree: true, characterData: true });
    conferir();
  })();

  // "O que você faz com esses dados?": repete ao lado de cada ação o dado que está na ficha.
  (function espelhar() {
    const ficha = $('#painel');
    const ler = (seletor) => $(seletor).textContent.trim();
    const fontes = {
      origem: () => ler('.js-origem'),
      caminho: () => [...document.querySelectorAll('.trajeto li')].map((li) => li.dataset.curto).join(' → '),
      regiao: () => ler('.js-regiao'),
      aparelho: () => ler('.js-modelo') && ler('.js-modelo') !== 'não detectado' ? ler('.js-modelo') : ler('.js-aparelho'),
      interesse: () => (ler('.atencao__frase').match(/"(.+)"/) || [])[1],
      visita: () => (ler('.js-visita') ? ler('.js-visita') + 'ª visita' : ''),
      clicou: () => ler('.js-clicou')
    };
    const alvos = [...document.querySelectorAll('[data-espelho]')];
    const copiar = () => alvos.forEach((alvo) => {
      const valor = fontes[alvo.dataset.espelho]() || 'ainda medindo';
      if (alvo.textContent !== valor) alvo.textContent = valor;
    });
    new MutationObserver(copiar).observe(ficha, { childList: true, subtree: true, characterData: true });
    copiar();
  })();

  // Abas da ficha: um assunto por vez.
  document.querySelectorAll('.guias button').forEach((botao, _, botoes) => {
    botao.addEventListener('click', () => {
      botoes.forEach((b) => {
        b.setAttribute('aria-pressed', String(b === botao));
        document.getElementById('guia-' + b.dataset.guia).hidden = b !== botao;
      });
      const feed = $('.ao-vivo ol');
      feed.scrollTop = feed.scrollHeight;
    });
  });

  const radar = window.peRadar({ aceitou, ler, gravar, registrar });

  // Rolagem de 50% e 90%: uma vez por carregamento, só na dataLayer.
  const marcos = [50, 90];
  window.addEventListener('scroll', () => {
    if (!marcos.length || !window.scrollY) return;
    const visto = (window.scrollY + window.innerHeight) / document.documentElement.scrollHeight * 100;
    while (marcos.length && visto >= marcos[0]) registrar('rolagem', { porcentagem: marcos.shift() }, true);
  }, { passive: true });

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

  if (!aceitou) mensagem = 'Opa, Pablo! Vi sua página e quero conversar.';
  const link = 'https://wa.me/' + NUMERO + '?text=' + encodeURIComponent(mensagem + (aceitou ? ' (ref: ' + codigo + ')' : ''));
  // Quanto a pessoa levou, desde que entrou nesta visita, para tocar no WhatsApp.
  function marcarChamada() {
    if (aceitou && !ler('sessionStorage', 'pe_decidiu')) {
      const tempo = duracao(Math.max(1, Math.round((Date.now() - inicio) / 1000)));
      gravar('sessionStorage', 'pe_decidiu', tempo);
      radar.anotar('decidiu chamar em ' + tempo);
    }
    gravar('localStorage', 'pe_clicou', '1');
    registrar('clique_whatsapp');
    mostrarClicou();
  }
  function mostrarClicou() {
    const tempo = ler('sessionStorage', 'pe_decidiu');
    texto('.js-clicou', !ler('localStorage', 'pe_clicou') ? 'Ainda não' : tempo ? 'Sim, você decidiu em ' + tempo +
      (visita > 1 ? ', na sua ' + visita + 'ª visita' : ', já na 1ª visita') : 'Sim');
  }
  document.querySelectorAll('.js-whats').forEach((botao) => {
    botao.href = link;
    botao.addEventListener('click', () => {
      marcarChamada();
    });
  });

  // Os botões de WhatsApp do topo e do celular só aparecem depois da demonstração.
  const liberarChamada = () => document.body.classList.add('viu-demo');
  new IntersectionObserver(([item]) => {
    if (!item.isIntersecting && item.boundingClientRect.top < 0) liberarChamada();
  }).observe($('#demo'));

  // Painel "o que eu já sei sobre você"
  const inicio = Number(ler('sessionStorage', 'pe_inicio')) || agora; // voltar da privacidade não zera
  const anterior = Number(ler('sessionStorage', 'pe_anterior')) || 0;
  const quando = (ms) => {
    const d = new Date(ms);
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' às ' +
      d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h');
  };
  function fraseDeRetorno() {
    if (visita < 2 || !anterior) return '';
    const min = Math.floor((inicio - anterior) / 60000);
    const passou = min < 60 ? Math.max(1, min) + ' min' : min < 1440 ? Math.floor(min / 60) + ' h'
      : Math.floor(min / 1440) + (min < 2880 ? ' dia' : ' dias');
    return 'Você entrou pela primeira vez em ' + quando(primeira) + '. Voltou depois de ' + passou + '.';
  }
  const duracao = (s) => (s < 60 ? s + ' s' : Math.floor(s / 60) + ' min ' + (s % 60) + ' s');

  // Tempo e quanto a pessoa viu de cada aba, somando todas as visitas neste navegador.
  let tempos = {};
  try { tempos = JSON.parse(ler('localStorage', 'pe_tempo')) || {}; } catch (e) { /* começa do zero */ }
  const porEnviar = {}; // segundos desta visita que ainda não foram para o servidor

  // Quantas vezes cada aba foi aberta, somando todas as visitas neste navegador.
  let ultimaAba = ler('sessionStorage', 'pe_aba_atual') || '';
  window.addEventListener('aba', () => {
    const aberta = document.querySelector('.aba:not([hidden])');
    if (!aceitou || !aberta || aberta.dataset.aba === ultimaAba) return;
    ultimaAba = aberta.dataset.aba;
    gravar('sessionStorage', 'pe_aba_atual', ultimaAba);
    const item = tempos[ultimaAba] || { s: 0, visto: 0 };
    tempos[ultimaAba] = { ...item, vezes: (Number(item.vezes) || 0) + 1 };
    gravar('localStorage', 'pe_tempo', JSON.stringify(tempos));
    mostrarTempos();
  });

  function contar() {
    if (!aceitou || document.visibilityState !== 'visible') return;
    const aberta = document.querySelector('.aba:not([hidden])');
    if (!aberta) return;
    const area = aberta.dataset.aba;
    const item = tempos[area] || { s: 0, visto: 0 };
    const visto = Math.min(100, Math.round((window.scrollY + window.innerHeight) / document.documentElement.scrollHeight * 100));
    tempos[area] = { ...item, s: (Number(item.s) || 0) + 1, visto: Math.max(Number(item.visto) || 0, visto) };
    porEnviar[area] = (porEnviar[area] || 0) + 1;
    gravar('localStorage', 'pe_tempo', JSON.stringify(tempos));
    radar.cadaSegundo();
    mostrarTempos();
  }

  function mostrarTempos() {
    placar();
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
  let clima = '';
  function saudacaoDaHora() {
    const agoraMesmo = new Date();
    const h = agoraMesmo.getHours();
    const dia = agoraMesmo.getDay(); // 0 é domingo
    if (h < 5) return 'De madrugada e vendo portfólio? ';
    const ola = h < 12 ? 'Bom dia. ' : h < 18 ? 'Boa tarde. ' : 'Boa noite. ';
    if (dia === 5 && h >= 18) return ola + 'Sexta à noite e você vendo portfólio? ';
    if (dia === 6 || dia === 0) return ola + (dia === 6 ? 'Sábado' : 'Domingo') + ' e você vendo portfólio? ';
    return h >= 22 ? ola + 'A essa hora ainda por aqui? ' : ola;
  }

  // Quão longe a pessoa está de mim (Nova Serrana). Pelo IP é só uma aproximação.
  function mostrarDistancia(lat, lon, peloIp) {
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
    const rad = Math.PI / 180;
    const a = Math.sin((lat + 19.876) * rad / 2) ** 2 +
      Math.cos(lat * rad) * Math.cos(-19.876 * rad) * Math.sin((lon + 44.985) * rad / 2) ** 2;
    const km = 12742 * Math.asin(Math.sqrt(a));
    texto('.js-distancia', km < 15 ? 'Você está pertinho, na região de Nova Serrana'
      : (peloIp ? 'Cerca de ' : '') + Math.round(km).toLocaleString('pt-BR') + ' km de Nova Serrana');
  }
  function frase() {
    texto('.js-frase', saudacaoDaHora() + 'Essa é a sua ' + visita + 'ª visita, pelo ' + aparelho +
      (regiao ? ', na região de ' + regiao : '') + '.' + (clima ? ' Aí faz ' + clima + ' agora.' : ''));
  }
  async function buscarClima(lat, lon) {
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
    try {
      const resposta = await fetch('/api/clima?lat=' + lat.toFixed(2) + '&lon=' + lon.toFixed(2), { signal: AbortSignal.timeout(8000) });
      const dados = await resposta.json();
      if (!Number.isFinite(dados.graus)) return;
      clima = dados.graus + ' °C' + (dados.ceu ? ', com ' + dados.ceu : '');
      texto('.js-clima', clima);
      frase();
    } catch (e) { /* fica sem o clima */ }
  }

  // Placar de interesse: conta simples do que a pessoa fez nesta página.
  function placar() {
    if (!aceitou) return;
    const abas = Object.values(tempos).filter((t) => t.vezes);
    const segundos = abas.reduce((soma, t) => soma + (Number(t.s) || 0), 0);
    const chamou = !!ler('localStorage', 'pe_clicou');
    const pontos = Math.min(100, Math.round(Math.min(segundos / 4, 30)) + Math.min(abas.length, 4) * 8 +
      Math.min(visita - 1, 2) * 9 + (chamou ? 30 : 0));
    const nivel = pontos >= 70 ? 'Lead quente' : pontos >= 35 ? 'Lead morno' : 'Lead frio';
    texto('.js-placar', nivel + ' · ' + pontos + '/100');
    $('.placar progress').value = pontos;
  }

  let peloGps = false; // depois do GPS, a resposta atrasada do IP não vale mais
  async function buscarRegiao() {
    try {
      const resposta = await fetch('/api/ip', { signal: AbortSignal.timeout(8000) });
      if (!resposta.ok) throw new Error(resposta.status);
      const dados = await resposta.json();
      texto('.js-ip', dados.ip || 'não detectado');
      texto('.js-operadora', dados.operadora ? dados.operadora + (dados.asn ? ' (AS' + dados.asn + ')' : '') : 'não detectado');
      radar.compararFuso(dados.fuso, dados.cidade);
      if (peloGps) return;
      buscarClima(parseFloat(dados.latitude), parseFloat(dados.longitude));
      mostrarDistancia(parseFloat(dados.latitude), parseFloat(dados.longitude), true);
      regiao = [dados.cidade, dados.uf].filter(Boolean).join(', ');
      texto('.js-regiao', regiao || 'Não deu para estimar pelo seu IP');
      frase();
      const achou = window.peGlobo.apontar(parseFloat(dados.latitude), parseFloat(dados.longitude), MARGEM_KM);
      texto('.js-globo-legenda', achou
        ? 'Pelo IP, que mostra onde a sua operadora se conecta. Às vezes é a capital.'
        : 'Não deu para marcar a sua região no mapa.');
    } catch (e) {
      texto('.js-ip', 'não detectado');
      texto('.js-operadora', 'não detectado');
      if (peloGps) return;
      // Sem IP nem GPS: aproximo para a América do Sul inteira, a região mais provável de quem vê esta página.
      window.peGlobo.apontar(-15, -60, 3800, 2.4);
      texto('.js-globo-legenda', 'Não achei a sua região exata: aproximando para a América do Sul.');
      texto('.js-regiao', 'América do Sul (aproximado)');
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
    if (!aceitou) return;
    liberarChamada();
    registrar('viu_rastreamento');
    texto('.js-origem', origem);
    texto('.js-origem-detalhe', detalheDaOrigem());
    texto('.js-aparelho', aparelho);
    texto('.js-visita', visita);
    texto('.js-primeira', quando(primeira));
    texto('.js-ultima', anterior ? quando(anterior) : 'esta é a primeira');
    texto('.js-retorno', fraseDeRetorno());
    mostrarClicou();
    texto('.js-codigo', codigo);
    frase();
    mostrarTempos();
    const mapa = document.createElement('script');
    mapa.src = 'terra.js';
    mapa.onload = () => window.peGlobo.iniciar($('.js-globo'));
    document.body.append(mapa);
    painelPronto = true;
    if (posicao) mostrarPosicao(false);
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

  // Três cidades possíveis: consulta aberta no OpenStreetMap; se falhar, a lista local.
  async function mostrarCidades(lat, lon) {
    texto('.js-regiao', 'Procurando cidades por perto…');
    let cidades = [];
    try {
      const resposta = await fetch('/api/cidades?lat=' + lat.toFixed(2) + '&lon=' + lon.toFixed(2), { signal: AbortSignal.timeout(20000) });
      cidades = (await resposta.json()).cidades || [];
    } catch (e) { /* cai na lista local */ }
    if (!cidades.length) cidades = window.peCidades(lat, lon);
    const juntas = cidades.length > 1 ? cidades.slice(0, -1).join(', ') + ' ou ' + cidades[cidades.length - 1] : cidades[0];
    texto('.js-regiao', !juntas ? 'Sua posição, pelo GPS'
      : (cidades.length > 1 ? 'Possivelmente uma destas: ' : 'Possivelmente: ') + juntas);
  }

  let posicao = null;
  let painelPronto = false;
  function esconderGps() {
    const painel = document.querySelector('.painel__gps');
    if (painel) painel.hidden = true;
  }
  function mostrarPosicao(peloBotao) {
    const coords = posicao;
    const painel = document.querySelector('.painel__gps');
    if (painel) painel.hidden = false;
    texto('.js-gps-texto', 'Latitude ' + coords.latitude.toFixed(5) +
      ', longitude ' + coords.longitude.toFixed(5) + ' (margem de ' + Math.round(coords.accuracy) + ' m).');
    window.peGlobo.apontar(coords.latitude, coords.longitude, coords.accuracy / 1000);
    afastado = false;
    texto('.js-ver-globo', 'Ver no globo');
    document.getElementById('globo').classList.remove('globo--mundo');
    texto('.js-globo-legenda', 'Agora pelo GPS do seu aparelho, com a permissão que você deu.');
    mostrarCidades(coords.latitude, coords.longitude);
    buscarClima(coords.latitude, coords.longitude);
    mostrarDistancia(coords.latitude, coords.longitude, false);
    regiao = ''; // a cidade estimada pelo IP deixa de valer
    frase();
    $('.js-nao-e-ai').hidden = true;
    if (peloBotao) $('#globo').scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  // Pede o GPS. Sozinho, logo depois de aceitar; ou pelo botão, para tentar de novo.
  // A pergunta de permissão é do navegador e não dá para pular.
  function pedirGps(peloBotao) {
    if (!navigator.geolocation) {
      esconderGps();
      return;
    }
    texto('.js-gps-texto', 'Esperando sua permissão…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        peloGps = true;
        posicao = coords;
        if (painelPronto) mostrarPosicao(peloBotao);
      },
      () => esconderGps(),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }
  $('.js-gps').addEventListener('click', () => pedirGps(true));
  if (aceitou) pedirGps(false);

  // Troca de conteúdo sem corte seco. Sem suporte no navegador, entra só um esmaecer em CSS.
  const calmo = window.matchMedia('(prefers-reduced-motion: reduce)');
  function comTransicao(trocar, entrando) {
    const cascata = () => {
      const alvo = entrando();
      if (!alvo || calmo.matches) return;
      alvo.classList.remove('entrando');
      void alvo.offsetWidth; // reinicia a animação
      alvo.classList.add('entrando');
    };
    if (!document.startViewTransition || calmo.matches) { trocar(); cascata(); return; }
    document.startViewTransition(() => { trocar(); cascata(); });
  }

  // Barra de leitura no topo.
  (function progresso() {
    const barra = $('.progresso');
    function medir() {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      barra.style.transform = 'scaleX(' + (total > 0 ? Math.min(1, window.scrollY / total) : 0) + ')';
    }
    window.addEventListener('scroll', medir, { passive: true });
    window.addEventListener('resize', medir);
    window.addEventListener('aba', medir);
    medir();
  })();

  // Abas: o endereço (#perfil, #rastreamento...) diz qual área aparece.
  (function abas() {
    const nav = $('.pilula');
    const marca = $('.pilula__marca');
    const links = Array.from(nav.querySelectorAll('a'));
    const paineis = Array.from(document.querySelectorAll('.aba'));
    let atual = links[0];
    let apontado = null;
    // Demanda e Rastreamento só abrem para quem aceitou.
    const TRANCADAS = aceitou ? [] : ['demanda', 'rastreamento'];
    links.forEach((link) => {
      if (!TRANCADAS.includes(link.hash.slice(1))) return;
      link.classList.add('trancada');
      link.setAttribute('aria-label', link.textContent + ' (trancada: aceite o diagnóstico para abrir)');
    });
    const abaDe = (nome) => {
      const dentro = nome ? document.getElementById(nome) : null;
      return paineis.find((p) => p.dataset.aba === nome) || (dentro && dentro.closest('.aba'));
    };
    document.addEventListener('click', (evento) => {
      const link = evento.target.closest('a[href^="#"]');
      const destino = link && abaDe(link.hash.slice(1));
      if (!destino || !TRANCADAS.includes(destino.dataset.aba)) return;
      evento.preventDefault();
      perguntar();
    });
    function mover() {
      const alvo = apontado || atual;
      links.forEach((link) => link.classList.toggle('ativo', link === alvo));
      marca.style.width = alvo.offsetWidth + 'px';
      marca.style.transform = 'translateX(' + alvo.offsetLeft + 'px)';
    }
    function abrir(trocou) {
      const nome = location.hash.slice(1);
      const dentro = nome ? document.getElementById(nome) : null;
      let painel = abaDe(nome);
      // endereço direto ou botão voltar para uma área trancada: fica no Perfil e pergunta
      if (painel && TRANCADAS.includes(painel.dataset.aba)) {
        history.replaceState(history.state, '', '#perfil');
        painel = paineis[0];
        perguntar();
      }
      // endereço que não é de área (rodapé, fecho): fica onde está
      if (!painel && nome && trocou) return;
      const aberto = painel || paineis[0];
      const mudar = () => {
      paineis.forEach((p) => { p.hidden = p !== aberto; });
      atual = links.find((link) => link.hash === '#' + aberto.dataset.aba);
      links.forEach((link) => (link === atual ? link.setAttribute('aria-current', 'page') : link.removeAttribute('aria-current')));
      mover();
      window.dispatchEvent(new Event('aba'));
      if (dentro && !dentro.matches('.aba') && aberto.contains(dentro)) dentro.scrollIntoView();
      else if (trocou) window.scrollTo({ top: 0, behavior: 'instant' });
      window.dispatchEvent(new Event('scroll'));
      };
      if (trocou && aberto.hidden) comTransicao(mudar, () => aberto);
      else mudar();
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
        marcarChamada();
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

  // As animações presas à rolagem só começam quando o bloco para na tela, com o celular
  // inteiro à vista, e terminam um pouco antes de soltar. Devolve de 0 a 1.
  function andamento(trilha, palco, folga) {
    const parada = parseFloat(getComputedStyle(palco).top) || 0;
    const faixa = (trilha.offsetHeight - palco.offsetHeight) * folga;
    return Math.max(0, Math.min(1, (parada - trilha.getBoundingClientRect().top) / faixa));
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
      if (botao.getAttribute('aria-pressed') === 'true') return;
      botoes.forEach((b) => b.setAttribute('aria-pressed', String(b === botao)));
      const paineis = [...document.querySelectorAll('[data-painel]')];
      comTransicao(() => {
        paineis.forEach((painel) => { painel.hidden = painel.dataset.painel !== botao.dataset.caminho; });
        // o caminho que apareceu precisa se medir de novo
        window.dispatchEvent(new Event('aba'));
        window.dispatchEvent(new Event('scroll'));
      }, () => paineis.find((painel) => !painel.hidden));
    }));
  })();

  // Parallax do topo: ele fica parado e o resto do perfil sobe por cima.
  (function topoParado() {
    const hero = $('.hero');
    const copia = hero.querySelector('.hero__copy');
    const semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)');
    function mover() {
      if (!hero.offsetParent) return;
      // em tela baixa o topo rola até o fim antes de parar
      hero.style.top = Math.min(0, window.innerHeight - hero.offsetHeight) + 'px';
      const parte = semMovimento.matches ? 0 : Math.min(1, window.scrollY / window.innerHeight);
      copia.style.transform = 'translateY(' + -90 * parte + 'px)';
      copia.style.opacity = 1 - parte * 1.2;
      hero.style.filter = 'brightness(' + (1 - parte * 0.55) + ')';
    }
    window.addEventListener('scroll', mover, { passive: true });
    window.addEventListener('resize', mover);
    window.addEventListener('aba', mover);
    mover();
  })();

  // O botão fixo de WhatsApp só aparece no fim da aba, depois que a pessoa viu o conteúdo,
  // e nunca junto de outro botão de WhatsApp que já esteja na tela.
  (function botaoNoFim() {
    const flutuante = $('.flutuante');
    const outros = [...document.querySelectorAll('main .js-whats')];
    function atualizar() {
      const falta = document.documentElement.scrollHeight - window.scrollY - window.innerHeight;
      const repetido = outros.some((botao) => {
        const caixa = botao.getBoundingClientRect();
        return caixa.height && caixa.bottom > 0 && caixa.top < window.innerHeight;
      });
      const noFim = window.scrollY > window.innerHeight && falta < window.innerHeight * 0.6;
      flutuante.classList.toggle('no-fim', noFim && !repetido);
    }
    window.addEventListener('scroll', atualizar, { passive: true });
    window.addEventListener('resize', atualizar);
    window.addEventListener('aba', atualizar);
    atualizar();
  })();
})();
