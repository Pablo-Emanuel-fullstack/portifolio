// Build da Vercel: copia a página para dist/ e preenche o config.js com as variáveis do projeto.
// Variáveis (Settings > Environment Variables): SUPABASE_URL e SUPABASE_ANON_KEY.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { esconder } from './iscas.mjs';

const PUBLICOS = ['index.html', 'privacidade.html', 'styles-01.css', 'script.js', 'radar.js', 'cidades.js', 'voltar.js', 'globo.js', 'terra.js', 'favicon.ico', 'foto-perfil.webp', 'fotos', 'bio', 'og.jpg'];
const url = (process.env.SUPABASE_URL || '').trim();
const chave = (process.env.SUPABASE_ANON_KEY || '').trim();

function parar(motivo) {
  console.error('Build interrompido: ' + motivo);
  process.exit(1);
}

// A chave vai para o navegador de quem visita: só a pública (anon) pode entrar aqui.
function chaveSecreta(valor) {
  if (valor.startsWith('sb_secret_')) return true;
  try {
    return JSON.parse(Buffer.from(valor.split('.')[1], 'base64url')).role !== 'anon';
  } catch (e) {
    return !valor.startsWith('sb_publishable_');
  }
}

let origem = '';
if (url || chave) {
  if (!url || !chave) parar('preencha SUPABASE_URL e SUPABASE_ANON_KEY juntas.');
  if (chaveSecreta(chave)) parar('SUPABASE_ANON_KEY não é a chave pública (anon). Nunca use a service_role aqui.');
  let endereco;
  try { endereco = new URL(url); } catch (e) { parar('SUPABASE_URL não é um endereço válido.'); }
  if (endereco.protocol !== 'https:') parar('SUPABASE_URL precisa começar com https://.');
  origem = endereco.origin;
}

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');
for (const item of PUBLICOS) cpSync(item, 'dist/' + item, { recursive: true });

writeFileSync('dist/config.js', 'window.PE_CONFIG = ' + JSON.stringify({ supabaseUrl: url, supabaseAnonKey: chave }) + ';\n');

if (origem) {
  const marca = "connect-src 'self'";
  const html = readFileSync('dist/index.html', 'utf8');
  if (!html.includes(marca)) parar('não achei o connect-src no index.html.');
  writeFileSync('dist/index.html', html.replace(marca, marca + ' ' + origem));
}

esconder('dist');

// A prévia do link (WhatsApp e redes) exige o endereço completo da imagem.
const dominio = process.env.VERCEL_ENV === 'preview' ? process.env.VERCEL_BRANCH_URL : process.env.VERCEL_PROJECT_PRODUCTION_URL;
const site = 'https://' + (dominio || 'portifolio-rosy-delta-80.vercel.app');
for (const pagina of ['dist/index.html', 'dist/bio/index.html']) {
  writeFileSync(pagina, readFileSync(pagina, 'utf8').replaceAll('__SITE__', site));
}

console.log(origem ? 'Página pronta, gravando em ' + origem : 'Página pronta, sem banco (variáveis vazias).');
