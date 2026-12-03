import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { daysSinceWorn, db, markWorn } from '../db';
import { suggest, type Suggestion } from '../lib/suggest';
import { MOODS, OCCASIONS, type Mood, type Occasion } from '../types';
import { Icon, ItemImg, Toast } from '../components/ui';
import { useWeather } from './Today';

export function creatorLink(s: Partial<Suggestion>) {
  const p = new URLSearchParams();
  for (const k of ['haut', 'bas', 'chaussures', 'veste'] as const) if (s[k]?.id) p.set(k, String(s[k]!.id));
  return `/creer?${p}`;
}

export default function Suggestions() {
  const [params] = useSearchParams();
  const mood = (params.get('mood') as Mood) || 'cosy';
  const occ = (params.get('occ') as Occasion) || 'travail';
  const nav = useNavigate();
  const { weather } = useWeather();
  const items = useLiveQuery(() => db.items.toArray(), []);
  const [days, setDays] = useState<Map<number, number>>(new Map());
  const [seed, setSeed] = useState(0);
  const [toast, setToast] = useState<string>();

  useEffect(() => { daysSinceWorn().then(setDays); }, []);
  const list = useMemo(() => (items ? suggest(items, mood, occ, weather, days, seed) : []), [items, mood, occ, weather, days, seed]);

  async function wear(s: Suggestion) {
    await markWorn([s.haut, s.bas, s.chaussures, s.veste].filter(Boolean).map((i) => i!.id!));
    setToast('Bonne journée !');
    setTimeout(() => nav('/'), 1200);
  }

  return (
    <div className="page">
      <button className="icon-btn" aria-label="Retour" onClick={() => nav(-1)}><Icon name="left" size={20} /></button>
      <div className="stack">
        <h1>Tes tenues du jour</h1>
        <div className="row wrap" style={{ gap: 6 }}>
          <span className="pill-info" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>{MOODS.find((m) => m.id === mood)?.label}</span>
          <span className="pill-info">{OCCASIONS.find((o) => o.id === occ)?.label}</span>
          {weather && <span className="pill-info">{weather.temp}°C · {weather.label}</span>}
        </div>
      </div>

      {items && list.length === 0 && (
        <div className="card empty">
          <h2>Pas encore assez de vêtements</h2>
          <p className="small muted" style={{ margin: 0 }}>Il faut au moins un haut et un bas pour composer une tenue.</p>
          <Link className="btn primary" to="/ajouter">Ajouter un vêtement</Link>
        </div>
      )}

      {list.map((s, i) => (
        <article key={`${seed}-${i}`} className="card suggestion">
          <div className="looks">
            <ItemImg item={s.haut} />
            <ItemImg item={s.bas} />
            {s.chaussures && <ItemImg item={s.chaussures} className="shoe" />}
          </div>
          <div className="stack" style={{ gap: 8, flex: 1, minWidth: 0 }}>
            <span className="small" style={{ fontWeight: 700, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: 0.4, fontSize: 12 }}>Proposition {i + 1}</span>
            <h2 style={{ fontSize: 16, lineHeight: 1.3 }}>
              {[s.haut, s.bas, s.chaussures, s.veste].filter(Boolean).map((x) => x!.name).join(', ')}
            </h2>
            <p className="small muted" style={{ margin: 0, lineHeight: 1.45 }}>{s.reason}</p>
            <div className="row" style={{ marginTop: 'auto' }}>
              <Link to={creatorLink(s)} className="btn small" style={{ flex: 1, background: '#fff' }}>Modifier</Link>
              <button className="btn small primary" style={{ flex: 1 }} onClick={() => wear(s)}>Je la porte</button>
            </div>
          </div>
        </article>
      ))}

      {list.length > 0 && (
        <button className="btn block" style={{ background: 'transparent', border: '1.5px dashed var(--dash)' }} onClick={() => setSeed(seed + 1)}>
          <Icon name="refresh" size={18} />Autres idées
        </button>
      )}
      {toast && <Toast text={toast} onDone={() => setToast(undefined)} />}
    </div>
  );
}
