// Função da Vercel: três cidades perto de um ponto, com dados do OpenStreetMap, sem conta nem chave.
// Primeiro o Photon (komoot); se falhar, o Overpass.
// Recebe a posição já arredondada (cerca de 1 km) e não guarda nada.
const SERVIDORES = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const RAIOS = [60000, 400000]; // em lugar isolado, procura mais longe

const km = (lat1, lon1, lat2, lon2) => Math.hypot(lat2 - lat1, (((lon2 - lon1 + 540) % 360) - 180) * Math.cos(lat1 * Math.PI / 180)) * 111.2;

async function consultar(consulta) {
  for (const servidor of SERVIDORES) {
    try {
      const resposta = await fetch(servidor, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'pagina-pessoal/1.0' },
        body: 'data=' + encodeURIComponent(consulta),
        signal: AbortSignal.timeout(6000)
      });
      if (resposta.ok) return (await resposta.json()).elements || [];
      console.error('cidades:', new URL(servidor).hostname, 'respondeu', resposta.status);
    } catch (e) { console.error('cidades:', new URL(servidor).hostname, e.name); } // tenta o próximo servidor
  }
  return null;
}

async function peloPhoton(lat, lon) {
  // o serviço não devolve em ordem de distância: peço vários dentro do raio e ordeno aqui
  for (const raio of [40, 120, 500]) {
    try {
      const resposta = await fetch('https://photon.komoot.io/reverse?lat=' + lat + '&lon=' + lon +
        '&osm_tag=place:city&osm_tag=place:town&radius=' + raio + '&limit=50', {
        headers: { 'User-Agent': 'pagina-pessoal/1.0' },
        signal: AbortSignal.timeout(5000)
      });
      if (!resposta.ok) { console.error('cidades: photon respondeu', resposta.status); return []; }
      const distancia = (f) => km(Number(lat), Number(lon), f.geometry.coordinates[1], f.geometry.coordinates[0]);
      const nomes = [...new Set(((await resposta.json()).features || [])
        .filter((f) => f.properties && f.properties.name && f.geometry)
        .sort((x, y) => distancia(x) - distancia(y))
        .map((f) => f.properties.name))].slice(0, 3);
      if (nomes.length === 3 || (nomes.length && raio === 500)) return nomes;
    } catch (e) { console.error('cidades: photon', e.name); return []; }
  }
  return [];
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ erro: 'use GET' });
  const { searchParams } = new URL(req.url, 'http://local');
  const ler = (nome) => (searchParams.get(nome) ? Number(searchParams.get(nome)) : NaN);
  const lat = ler('lat'), lon = ler('lon');
  if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return res.status(400).json({ erro: 'lat e lon inválidas' });
  const a = lat.toFixed(2), o = lon.toFixed(2);

  const primeiras = await peloPhoton(a, o);
  if (primeiras.length) return res.status(200).json({ cidades: primeiras });

  for (const raio of RAIOS) {
    const lugares = await consultar('[out:json][timeout:5];node(around:' + raio + ',' + a + ',' + o + ')["place"~"^(city|town)$"];out body 500;');
    if (!lugares) break;
    const cidades = [...new Set(lugares
      .filter((l) => l.tags && l.tags.name)
      .sort((x, y) => km(a * 1, o * 1, x.lat, x.lon) - km(a * 1, o * 1, y.lat, y.lon))
      .map((l) => l.tags['name:pt'] || l.tags.name))].slice(0, 3);
    if (cidades.length === 3 || (cidades.length && raio === RAIOS[RAIOS.length - 1])) return res.status(200).json({ cidades });
  }
  res.status(200).json({ cidades: [] });
}
