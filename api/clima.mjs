// Função da Vercel: o tempo agora num ponto, pelo Open-Meteo, sem conta nem chave.
// O plano gratuito deles é para uso não comercial. Recebe a posição arredondada e não guarda nada.
const CEU = [[0, 'céu limpo'], [2, 'poucas nuvens'], [3, 'céu nublado'], [48, 'neblina'], [57, 'garoa'], [67, 'chuva'],
  [77, 'neve'], [82, 'pancadas de chuva'], [86, 'neve'], [99, 'temporal']];

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ erro: 'use GET' });
  const { searchParams } = new URL(req.url, 'http://local');
  const ler = (nome) => (searchParams.get(nome) ? Number(searchParams.get(nome)) : NaN);
  const lat = ler('lat'), lon = ler('lon');
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return res.status(400).json({ erro: 'lat e lon inválidas' });
  try {
    const resposta = await fetch('https://api.open-meteo.com/v1/forecast?latitude=' + lat.toFixed(2) +
      '&longitude=' + lon.toFixed(2) + '&current=temperature_2m,weather_code', { signal: AbortSignal.timeout(5000) });
    if (!resposta.ok) throw new Error('respondeu ' + resposta.status);
    const agora = (await resposta.json()).current || {};
    if (!Number.isFinite(agora.temperature_2m)) throw new Error('sem temperatura');
    const ceu = CEU.find(([ate]) => agora.weather_code <= ate);
    return res.status(200).json({ graus: Math.round(agora.temperature_2m), ceu: ceu ? ceu[1] : '' });
  } catch (e) {
    console.error('clima:', e.message);
    return res.status(200).json({});
  }
}
