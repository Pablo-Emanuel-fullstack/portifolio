(function () {
  'use strict';
  const ICONES = {
    whatsapp: 'M12 3a9 9 0 0 0-7.7 13.6L3 21l4.5-1.2A9 9 0 1 0 12 3zM8.8 8.2c.5-.5 1.2-.4 1.5.2l.8 1.8-.8 1c.8 1.6 1.9 2.7 3.5 3.4l.9-1 1.9.9c.4.6-.1 1.7-1.1 2-2.600.600-7.200-2.900-7.700-6.100-.100-.800.400-1.700 1-2.200z',
    pagina: 'M4 5h16v14H4zM4 9h16M8 13h8M8 16h5',
    // símbolo oficial do GitHub (Octicons, MIT): é preenchido, não traçado
    github: 'M10.226 17.284c-2.965-.36-5.054-2.493-5.054-5.256 0-1.123.404-2.336 1.078-3.144-.292-.741-.247-2.314.09-2.965.898-.112 2.111.36 2.83 1.01.853-.269 1.752-.404 2.853-.404 1.1 0 1.999.135 2.807.382.696-.629 1.932-1.1 2.83-.988.315.606.36 2.179.067 2.942.72.854 1.101 2 1.101 3.167 0 2.763-2.089 4.852-5.098 5.234.763.494 1.28 1.572 1.28 2.807v2.336c0 .674.561 1.056 1.235.786 4.066-1.55 7.255-5.615 7.255-10.646C23.5 6.188 18.334 1 11.978 1 5.62 1 .5 6.188.5 12.545c0 4.986 3.167 9.12 7.435 10.669.606.225 1.19-.18 1.19-.786V20.63a2.9 2.9 0 0 1-1.078.224c-1.483 0-2.359-.808-2.987-2.313-.247-.607-.517-.966-1.034-1.033-.27-.023-.359-.135-.359-.27 0-.27.45-.471.898-.471.652 0 1.213.404 1.797 1.235.45.651.921.943 1.483.943.561 0 .92-.202 1.437-.719.382-.381.674-.718.944-.943',
    linkedin: 'M4 4h16v16H4zM8 11v5M8 8v.01M12 16v-5M12 13c0-1.2.9-2 2-2s2 .8 2 2v3'
  };
  const svg = (caminho, cheio) => {
    const ns = 'http://www.w3.org/2000/svg';
    const el = document.createElementNS(ns, 'svg');
    el.setAttribute('viewBox', '0 0 24 24');
    el.setAttribute('aria-hidden', 'true');
    if (cheio) el.setAttribute('class', 'cheio');
    const traco = document.createElementNS(ns, 'path');
    traco.setAttribute('d', caminho);
    el.appendChild(traco);
    return el;
  };
  // Trajeto, no mesmo endereço do portfólio. Quem aceitou o diagnóstico lá tem os passos
  // guardados no navegador, e as duas páginas enxergam. Antes disso, os passos ficam só nesta
  // aba e vão junto no endereço quando a pessoa abre o portfólio.
  function escolha() {
    try { return JSON.parse(localStorage.getItem('pe_consent')).escolha; } catch (e) { return ''; }
  }
  function ler(onde) {
    try { return JSON.parse(window[onde].getItem('pe_trajeto')) || []; } catch (e) { return []; }
  }
  function passo(nome) {
    if (escolha() === 'nao') return;
    const onde = escolha() === 'sim' ? 'localStorage' : 'sessionStorage';
    const passos = ler(onde);
    if (passos[passos.length - 1] === nome) return;
    try { window[onde].setItem('pe_trajeto', JSON.stringify(passos.concat(nome).slice(-5))); } catch (e) { /* sem armazenamento */ }
  }
  passo('bio');
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') passo('bio');
  });

  const lista = document.getElementById('lista');
  (window.LINKS || []).forEach((link) => {
    // só endereços de site: um link colado errado não vira botão
    if (!/^https:\/\//.test(link.url || '') && !(link.url || '').startsWith(location.origin + '/')) return;
    const a = document.createElement('a');
    a.href = link.url;
    a.target = '_blank';
    // no portfólio (mesmo endereço) deixo a referência, para ele saber que a pessoa veio daqui
    a.rel = link.icone === 'pagina' ? 'noopener' : 'noopener noreferrer';
    if (link.destaque) a.className = link.destaque;
    a.addEventListener('click', () => {
      if (link.icone !== 'pagina') { passo(link.icone); return; }
      const destino = new URL(link.url);
      // com o diagnóstico aceito, o portfólio já lê os passos guardados
      if (escolha() === '') destino.searchParams.set('trajeto', ler('sessionStorage').join('.'));
      a.href = destino.href;
    });
    const titulo = document.createElement('b');
    titulo.textContent = link.titulo;
    a.append(svg(ICONES[link.icone] || ICONES.pagina, link.icone === 'github'), titulo);
    const li = document.createElement('li');
    li.appendChild(a);
    lista.appendChild(li);
  });
})();
