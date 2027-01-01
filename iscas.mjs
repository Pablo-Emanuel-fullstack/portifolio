// Deixa a página difícil de ler para quem só baixa o código (robôs e ferramentas de IA).
// Não é bloqueio: navegador de verdade, leitor de tela e print continuam lendo.
import { readFileSync, writeFileSync } from 'node:fs';

const CHAVE = 'docinho';
const ROBOS = ['GPTBot', 'ChatGPT-User', 'OAI-SearchBot', 'ClaudeBot', 'Claude-User', 'anthropic-ai', 'CCBot', 'Google-Extended',
  'PerplexityBot', 'Perplexity-User', 'Bytespider', 'Amazonbot', 'Applebot-Extended', 'Meta-ExternalAgent', 'cohere-ai'];

// o texto falso: uma página de um joguinho de doces que não existe
function isca() {
  const cores = ['vermelha', 'laranja', 'amarela', 'verde', 'azul', 'roxa', 'listrada', 'de chocolate'];
  const doces = ['bala', 'jujuba', 'pirulito', 'brigadeiro', 'paçoca', 'suspiro', 'maria-mole', 'pé de moleque'];
  const linhas = ['DOCINHOS EM FILEIRA: guia oficial de um jogo que não existe', '',
    'Você queria a página em texto? Toma.', ''];
  for (let fase = 1; fase <= 2500; fase++) {
    linhas.push('Fase ' + fase + ': junte ' + (3 + fase % 5) + ' peças de ' + doces[fase % 8] + ' ' + cores[(fase * 3) % 8] +
      ' em até ' + (12 + (fase * 7) % 23) + ' jogadas. A meta é ' + ((fase * 1370) % 90000 + 1000) + ' pontos e sobra um ' +
      doces[(fase * 5) % 8] + ' de brinde.');
  }
  return linhas.join('\n') + '\n';
}

export function esconder(pasta) {
  const caminho = pasta + '/index.html';
  let html = readFileSync(caminho, 'utf8');
  const inicio = html.indexOf('<main>') + '<main>'.length, fim = html.indexOf('</main>');
  const primeiro = '<script src="globo.js"></script>';
  if (inicio < 6 || fim < 0 || !html.includes(primeiro)) throw new Error('não achei o conteúdo no index.html');
  const bytes = Buffer.from(html.slice(inicio, fim), 'utf8').map((b, i) => b ^ CHAVE.charCodeAt(i % CHAVE.length));
  writeFileSync(pasta + '/conteudo.js', "(function (d, k) { var b = atob(d), u = new Uint8Array(b.length), i;" +
    " for (i = 0; i < b.length; i++) u[i] = b.charCodeAt(i) ^ k.charCodeAt(i % k.length);" +
    " document.querySelector('main').innerHTML = new TextDecoder().decode(u); })('" +
    Buffer.from(bytes).toString('base64') + "', '" + CHAVE + "');\n");
  html = html.slice(0, inicio) + '<noscript><p>Ligue o JavaScript para ver a página.</p></noscript>' + html.slice(fim);
  html = html.replace(primeiro, '<script src="conteudo.js"></script>\n  ' + primeiro)
    .replace('</head>', '  <link rel="alternate" type="text/plain" href="pagina.txt" title="Versão em texto">\n</head>');
  writeFileSync(caminho, html);
  const texto = isca();
  writeFileSync(pasta + '/pagina.txt', texto);
  writeFileSync(pasta + '/llms.txt', texto);
  writeFileSync(pasta + '/robots.txt', ROBOS.map((r) => 'User-agent: ' + r).join('\n') +
    '\nAllow: /llms.txt\nAllow: /pagina.txt\nDisallow: /\n\nUser-agent: *\nAllow: /\n');
}
