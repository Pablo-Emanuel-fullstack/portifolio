// O que aparece na aba Rastreamento além do básico: feed ao vivo das ações.
// Só funciona para quem aceitou; nada daqui vai para o banco.
window.peRadar = (function () {
  'use strict';
  const MAX_LINHAS = 40;
  const calmo = window.matchMedia('(prefers-reduced-motion: reduce)');

  return function iniciar({ aceitou, ler, gravar, registrar }) {
    if (!aceitou) return { anotar() {}, cadaSegundo() {} };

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

    // o bloco que está no meio da tela agora
    function blocoNoMeio() {
      const aba = abaAberta();
      const meio = document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2);
      const secao = meio && meio.closest('section');
      if (!aba || !secao || !aba.contains(secao) || secao.matches('.proximo')) return '';
      const titulo = secao.querySelector('h2, h1');
      return titulo ? titulo.textContent.trim().replace(/\s+/g, ' ').slice(0, 60) : '';
    }
    const blocos = {};
    function cadaSegundo() {
      const nome = blocoNoMeio();
      if (!nome) return;
      blocos[nome] = (blocos[nome] || 0) + 1;
      if (blocos[nome] === 20) anotar('parou 20 s em "' + nome + '"');
    }

    return { anotar, cadaSegundo };
  };
})();
