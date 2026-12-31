// Função da Vercel: diz a quem visita o IP, a operadora e a região em que ela se conecta.
// Não guarda nada. A consulta usa o GeoJS, que não pede chave.
import { isIP } from 'node:net';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ erro: 'use GET' });
  const ip = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  if (!isIP(ip)) return res.status(200).json({});

  let geo = {};
  try {
    const resposta = await fetch('https://get.geojs.io/v1/ip/geo/' + encodeURIComponent(ip) + '.json', { signal: AbortSignal.timeout(5000) });
    if (resposta.ok) geo = await resposta.json();
  } catch (e) { /* cai nos cabeçalhos da Vercel */ }

  const daVercel = (nome) => {
    try { return decodeURIComponent(req.headers['x-vercel-ip-' + nome] || ''); } catch (e) { return ''; }
  };
  res.status(200).json({
    ip,
    pais: geo.country || daVercel('country'),
    uf: geo.region || daVercel('country-region'),
    cidade: geo.city || daVercel('city'),
    latitude: Number(geo.latitude || daVercel('latitude')) || null,
    longitude: Number(geo.longitude || daVercel('longitude')) || null,
    fuso: geo.timezone || daVercel('timezone'),
    asn: Number(geo.asn) || null,
    operadora: geo.organization_name || ''
  });
}
