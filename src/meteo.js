// Météo par Open-Meteo, sans compte. Rien n'est demandé tant qu'aucune ville n'est choisie ; seule la position arrondie de la ville est envoyée.
const TEMPS = c => c <= 1 ? 'soleil' : c === 2 ? 'eclair' : c === 3 || c === 45 || c === 48 ? 'nuage' : 'pluie';
const NOM = c => c === 0 ? 'Ciel dégagé' : c === 1 ? 'Beau temps' : c === 2 ? 'Éclaircies' : c === 3 ? 'Nuageux' : c < 50 ? 'Brouillard' : c < 60 ? 'Bruine' : c < 70 ? 'Pluie' : c < 80 ? 'Neige' : c < 85 ? 'Averses' : c < 90 ? 'Averses de neige' : 'Orage';
const lire = async (u, prendre = fetch) => { const r = await prendre(u, { signal: AbortSignal.timeout(12000) }); if (!r.ok) throw new Error('météo ' + r.status); return r.json(); };
const icone = (c, jour) => { const t = TEMPS(c); return !jour && (t === 'soleil' || t === 'eclair') ? 'nuit' : t; };
async function chercherVille(nom, prendre) {
  nom = String(nom || '').trim().slice(0, 60); if (nom.length < 2) return [];
  const j = await lire('https://geocoding-api.open-meteo.com/v1/search?count=6&language=fr&format=json&name=' + encodeURIComponent(nom), prendre);
  return (j.results || []).map(v => ({ nom: String(v.name), ou: [v.admin2 || v.admin1, v.country].filter(Boolean).join(', '), lat: Math.round(v.latitude * 100) / 100, lon: Math.round(v.longitude * 100) / 100 }));
}
async function temps(v, prendre) {
  const j = await lire(`https://api.open-meteo.com/v1/forecast?latitude=${v.lat}&longitude=${v.lon}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day&hourly=temperature_2m,weather_code,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=4&forecast_hours=7`, prendre), c = j.current, r = Math.round;
  return { ville: v.nom, t: r(c.temperature_2m), ressenti: r(c.apparent_temperature), vent: r(c.wind_speed_10m), nom: NOM(c.weather_code), icone: icone(c.weather_code, c.is_day), vu: Date.now(),
    heures: j.hourly.time.map((h, i) => ({ h: +h.slice(11, 13), t: r(j.hourly.temperature_2m[i]), icone: icone(j.hourly.weather_code[i], j.hourly.is_day[i]) })).slice(1, 7),
    jours: j.daily.time.map((d, i) => ({ d, min: r(j.daily.temperature_2m_min[i]), max: r(j.daily.temperature_2m_max[i]), icone: TEMPS(j.daily.weather_code[i]) })).slice(1, 4) };
}
module.exports = { chercherVille, temps };
