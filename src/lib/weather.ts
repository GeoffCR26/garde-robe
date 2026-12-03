// Météo du jour via Open-Meteo (gratuit, sans clé). Position du téléphone,
// avec repli sur la dernière position connue.

export interface Weather {
  temp: number; // température ressentie moyenne de la journée (°C)
  label: string;
  rain: boolean;
}

const LABELS: [number[], string][] = [
  [[0], 'Ensoleillé'], [[1, 2], 'Éclaircies'], [[3], 'Nuageux'], [[45, 48], 'Brouillard'],
  [[51, 53, 55, 56, 57], 'Bruine'], [[61, 63, 65, 66, 67, 80, 81, 82], 'Pluie'],
  [[71, 73, 75, 77, 85, 86], 'Neige'], [[95, 96, 99], 'Orage']
];

function position(): Promise<{ lat: number; lon: number }> {
  return new Promise((res, rej) => {
    const saved = localStorage.getItem('derniere-position');
    if (!navigator.geolocation) return saved ? res(JSON.parse(saved)) : rej(new Error('pas de géoloc'));
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const pos = { lat: +p.coords.latitude.toFixed(2), lon: +p.coords.longitude.toFixed(2) };
        localStorage.setItem('derniere-position', JSON.stringify(pos));
        res(pos);
      },
      () => (saved ? res(JSON.parse(saved)) : rej(new Error('position refusée'))),
      { timeout: 8000, maximumAge: 3 * 3600 * 1000 }
    );
  });
}

export async function getWeather(): Promise<Weather> {
  const { lat, lon } = await position();
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&daily=weather_code,apparent_temperature_max,apparent_temperature_min,precipitation_probability_max&timezone=auto&forecast_days=1`;
  const r = await fetch(url);
  if (!r.ok) throw new Error('météo indisponible');
  const j = await r.json();
  const code: number = j.daily.weather_code[0];
  const temp = Math.round((j.daily.apparent_temperature_max[0] + j.daily.apparent_temperature_min[0]) / 2);
  const label = LABELS.find(([codes]) => codes.includes(code))?.[1] ?? 'Variable';
  return { temp, label, rain: (j.daily.precipitation_probability_max[0] ?? 0) >= 50 };
}
