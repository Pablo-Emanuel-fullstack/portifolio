// O que aparece na aba Rastreamento além do básico: feed ao vivo das ações.
// Só funciona para quem aceitou; nada daqui vai para o banco.
window.peRadar = (function () {
  'use strict';
  const MAX_LINHAS = 10;
  const calmo = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Nada aqui é inventado: o que o navegador não informa vira "não detectado".
  const NAO = 'não detectado';
  const poe = (seletor, valor) => { document.querySelector(seletor).textContent = valor || NAO; };

  function navegador(ua) {
    // os apps e os navegadores que se identificam vêm antes, porque quase todos também dizem "Chrome"
    const nomes = [['Instagram', /Instagram (\d+)/], ['Facebook', /(?:FBAV|FBSV)\/(\d+)/], ['LinkedIn', /LinkedInApp/],
      ['TikTok', /musical_ly|TikTok/i], ['App do Google', /GSA\/(\d+)/], ['Edge', /Edg(?:A|iOS)?\/(\d+)/],
      ['Opera GX', /OPX\/(\d+)/], ['Opera', /(?:OPR|OPT|OPiOS)\/(\d+)/], ['Samsung Internet', /SamsungBrowser\/(\d+)/], ['Vivaldi', /Vivaldi\/(\d+)/],
      ['DuckDuckGo', /(?:DuckDuckGo|Ddg)\/(\d+)/], ['Yandex', /YaBrowser\/(\d+)/], ['UC Browser', /UCBrowser\/(\d+)/],
      ['Navegador da Xiaomi', /MiuiBrowser\/(\d+)/], ['Chrome', /(?:CriOS|Chrome)\/(\d+)/], ['Firefox', /(?:FxiOS|Firefox)\/(\d+)/],
      ['Safari', /Version\/(\d+).*Safari/]];
    const achou = nomes.find(([, regra]) => regra.test(ua));
    const versao = achou && ua.match(achou[1])[1];
    return achou ? achou[0] + (versao ? ' ' + versao : '') : '';
  }
  async function sistema(ua) {
    const ios = ua.match(/(?:iPhone|CPU) OS (\d+)[_.](\d+)/);
    if (ios) return (/iPad/.test(ua) ? 'iPadOS ' : 'iOS ') + ios[1] + '.' + ios[2];
    // Android e Windows escondem a versão no user agent; os Client Hints contam, onde existem
    let versao = '';
    try { versao = (await navigator.userAgentData.getHighEntropyValues(['platformVersion'])).platformVersion.split('.')[0]; } catch (e) { /* sem hints */ }
    if (/Android/.test(ua)) return 'Android' + (versao ? ' ' + versao : '');
    if (/Windows/.test(ua)) return versao ? (Number(versao) >= 13 ? 'Windows 11' : 'Windows 10') : 'Windows';
    if (/Macintosh/.test(ua)) return 'macOS';
    return /Linux/.test(ua) ? 'Linux' : '';
  }

  // Android com Chrome conta o código do modelo; iPhone e computador não contam.
  async function modelo() {
    try {
      const codigo = (await navigator.userAgentData.getHighEntropyValues(['model'])).model.trim();
      return codigo && /^SM-/.test(codigo) ? 'Samsung ' + codigo : codigo;
    } catch (e) { return ''; }
  }

  async function aparelhoEConexao() {
    const ua = navigator.userAgent;
    poe('.js-modelo', await modelo());
    // o Brave se apresenta como Chrome de propósito, mas oferece uma pergunta própria
    let brave = false;
    try { brave = !!(navigator.brave && await navigator.brave.isBrave()); } catch (e) { /* não é */ }
    // o Opera GX de computador só se distingue pela lista de marcas
    const marcas = (navigator.userAgentData && navigator.userAgentData.brands) || [];
    const gx = marcas.some((m) => m.brand === 'Opera GX');
    poe('.js-navegador', brave ? 'Brave' : gx ? 'Opera GX' : navegador(ua));
    poe('.js-sistema', await sistema(ua));
    poe('.js-fuso', Intl.DateTimeFormat().resolvedOptions().timeZone);

    const rede = navigator.connection;
    const tipos = { wifi: 'Wi-Fi', cellular: 'rede móvel', ethernet: 'cabo' };
    function conexao() {
      // só o tipo de rede, que o Chrome no Android informa; a velocidade dele é limitada e imprecisa
      poe('.js-conexao', rede ? tipos[rede.type] : '');
    }
    conexao();
    if (rede && rede.addEventListener) rede.addEventListener('change', conexao);

    try {
      const bateria = await navigator.getBattery();
      const mostrar = () => poe('.js-bateria', Math.round(bateria.level * 100) + '%' + (bateria.charging ? ', carregando' : ''));
      mostrar();
      bateria.addEventListener('levelchange', mostrar);
      bateria.addEventListener('chargingchange', mostrar);
    } catch (e) { poe('.js-bateria', ''); }
  }

  // o fuso do aparelho contra o da região do IP
  function compararFuso(fusoDoIp, cidadeDoIp) {
    const meu = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const nome = (fuso) => fuso.split('/').pop().replace(/_/g, ' ');
    document.querySelector('.js-fuso-aviso').textContent = fusoDoIp && meu && fusoDoIp !== meu
      ? 'Seu aparelho diz ' + nome(meu) + ', seu IP diz ' + (cidadeDoIp || nome(fusoDoIp)) + '.' : '';
  }

  return function iniciar({ aceitou, ler, gravar, registrar }) {
    if (!aceitou) return { anotar() {}, cadaSegundo() {}, compararFuso() {} };
    aparelhoEConexao();

    let linhas = [];
    try { linhas = JSON.parse(ler('sessionStorage', 'pe_feed')) || []; } catch (e) { /* começa vazio */ }
    const lista = document.querySelector('.ao-vivo ol');

    function item([hora, texto]) {
      const li = document.createElement('li');
      const t = document.createElement('time');
      const s = document.createElement('span');
      t.textContent = hora;
      s.textContent = texto;
      li.append(t, s);
      return li;
    }
    // a linha nova é "digitada"; com movimento reduzido ela aparece inteira
    function digitar(li, texto) {
      const s = li.lastChild;
      if (calmo.matches || !lista.offsetParent) return;
      let i = 0;
      const passo = setInterval(() => {
        s.textContent = texto.slice(0, i += 2);
        if (i >= texto.length) clearInterval(passo);
      }, 22);
    }
    function anotar(texto) {
      const linha = [new Date().toLocaleTimeString('pt-BR'), texto];
      linhas.push(linha);
      linhas = linhas.slice(-MAX_LINHAS);
      gravar('sessionStorage', 'pe_feed', JSON.stringify(linhas));
      const li = item(linha);
      lista.append(li);
      while (lista.children.length > MAX_LINHAS) lista.firstChild.remove();
      digitar(li, texto);
      lista.scrollTop = lista.scrollHeight;
    }
    linhas = linhas.slice(-MAX_LINHAS);
    lista.replaceChildren(...linhas.map(item));

    const abaAberta = () => document.querySelector('.aba:not([hidden])');
    const nomeDaAba = (aba) => aba.dataset.aba.charAt(0).toUpperCase() + aba.dataset.aba.slice(1);

    // entrou numa aba
    let ultima = '';
    window.addEventListener('aba', () => {
      const aba = abaAberta();
      if (!aba || aba.dataset.aba === ultima) return;
      ultima = aba.dataset.aba;
      anotar('entrou na aba ' + nomeDaAba(aba));
    });

    // rolagem de cada aba em quartos
    const marcos = {};
    window.addEventListener('scroll', () => {
      const aba = abaAberta();
      if (!aba || !window.scrollY) return;
      const visto = (window.scrollY + window.innerHeight) / document.documentElement.scrollHeight * 100;
      const faltam = marcos[aba.dataset.aba] || (marcos[aba.dataset.aba] = [25, 50, 75, 100]);
      let marco = 0;
      while (faltam.length && visto >= faltam[0] - 0.5) marco = faltam.shift();
      if (!marco) return;
      anotar('rolou ' + marco + '% de ' + nomeDaAba(aba));
      registrar('rolagem_aba', { aba: aba.dataset.aba, porcentagem: marco }, true);
    }, { passive: true });

    // toques em botões e links de ação
    document.addEventListener('click', (evento) => {
      const alvo = evento.target.closest('.botao, .caminhos button, .js-gps, .js-ver-globo, .js-nao-e-ai');
      if (!alvo || alvo.closest('.portao')) return;
      const whats = (alvo.href || '').startsWith('https://wa.me/');
      anotar(whats ? 'clicou no WhatsApp' : 'tocou em "' + alvo.textContent.trim().slice(0, 40) + '"');
      if (!whats) registrar('clique_cta', { rotulo: alvo.textContent.trim().slice(0, 40) }, true);
    });

    // 3 ou mais toques seguidos no mesmo lugar: algo irritou ou não respondeu
    let toques = [];
    document.addEventListener('pointerdown', (evento) => {
      const agora = Date.now();
      toques = toques.filter((t) => agora - t.em < 1000 && Math.hypot(t.x - evento.clientX, t.y - evento.clientY) < 30);
      toques.push({ em: agora, x: evento.clientX, y: evento.clientY });
      if (toques.length !== 3) return;
      anotar('tocou várias vezes seguidas no mesmo lugar');
      registrar('rage_click', {}, true);
    }, { passive: true });

    // intenção de saída: mouse escapando pelo topo, ou a página indo para o fundo
    let avisouTopo = 0;
    document.addEventListener('mouseout', (evento) => {
      if (evento.relatedTarget || evento.clientY > 0 || Date.now() - avisouTopo < 30000) return;
      avisouTopo = Date.now();
      anotar('levou o mouse para sair da página');
      registrar('intencao_saida', { como: 'mouse' }, true);
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        anotar('saiu para outra aba ou aplicativo');
        registrar('intencao_saida', { como: 'troca_de_app' }, true);
      } else anotar('voltou para a página');
    });

    // o bloco que está no meio da tela agora
    function blocoNoMeio() {
      const aba = abaAberta();
      const meio = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2);
      const secao = meio && meio.closest('section');
      if (!aba || !secao || !aba.contains(secao) || secao.matches('.proximo')) return '';
      const titulo = secao.querySelector('h2, h1');
      return titulo ? titulo.textContent.trim().replace(/\s+/g, ' ').slice(0, 60) : '';
    }
    // tempo por bloco, somando as visitas neste navegador; o campeão fica em destaque
    let blocos = {};
    try { blocos = JSON.parse(ler('localStorage', 'pe_blocos')) || {}; } catch (e) { /* começa do zero */ }
    const avisados = new Set();
    function mostrarBlocos() {
      const total = Object.values(blocos).reduce((soma, s) => soma + s, 0);
      const maiores = Object.entries(blocos).sort((a, b) => b[1] - a[1]).slice(0, 3);
      const parte = (s) => Math.round(s / total * 100);
      document.querySelector('.atencao__frase').textContent = total
        ? 'Você passou ' + parte(maiores[0][1]) + '% do tempo no bloco "' + maiores[0][0] + '".'
        : 'Ainda medindo onde você para.';
      document.querySelector('.atencao ol').replaceChildren(...maiores.map(([nome, s]) => {
        const li = document.createElement('li');
        const rotulo = document.createElement('span');
        const valor = document.createElement('b');
        const barra = document.createElement('progress');
        rotulo.textContent = nome;
        valor.textContent = parte(s) + '%';
        barra.max = 100;
        barra.value = parte(s);
        barra.setAttribute('aria-hidden', 'true');
        li.append(rotulo, valor, barra);
        return li;
      }));
    }
    mostrarBlocos();
    function cadaSegundo() {
      const nome = blocoNoMeio();
      if (!nome) return;
      blocos[nome] = (blocos[nome] || 0) + 1;
      gravar('localStorage', 'pe_blocos', JSON.stringify(blocos));
      mostrarBlocos();
      if (blocos[nome] >= 20 && !avisados.has(nome)) { avisados.add(nome); anotar('parou 20 s em "' + nome + '"'); }
    }

    return { anotar, cadaSegundo, compararFuso };
  };
})();
