import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { getWeather, type Weather } from '../lib/weather';
import { MOODS, OCCASIONS, type Mood, type Occasion } from '../types';
import { Icon, ItemImg } from '../components/ui';

export function useWeather() {
  const [weather, setWeather] = useState<Weather | null>(() => {
    const c = sessionStorage.getItem('meteo');
    return c ? JSON.parse(c) : null;
  });
  const [error, setError] = useState(false);
  useEffect(() => {
    if (weather) return;
    getWeather()
      .then((w) => { sessionStorage.setItem('meteo', JSON.stringify(w)); setWeather(w); })
      .catch(() => setError(true));
  }, [weather]);
  return { weather, error };
}

const formatDate = () => {
  const s = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

export default function Today() {
  const nav = useNavigate();
  const { weather, error } = useWeather();
  const [mood, setMood] = useState<Mood>(() => (sessionStorage.getItem('mood') as Mood) || 'cosy');
  const [occ, setOcc] = useState<Occasion>(() => (sessionStorage.getItem('occasion') as Occasion) || 'travail');
  const count = useLiveQuery(() => db.items.count(), [], 0);
  const recent = useLiveQuery(async () => {
    const last = await db.worn.orderBy('id').reverse().limit(3).toArray();
    const ids = [...new Set(last.flatMap((w) => w.itemIds))].slice(0, 5);
    return (await db.items.bulkGet(ids)).filter(Boolean);
  }, []);
  const name = localStorage.getItem('prenom') || 'Marie';

  useEffect(() => { sessionStorage.setItem('mood', mood); sessionStorage.setItem('occasion', occ); }, [mood, occ]);

  return (
    <div className="page">
      <div className="stack" style={{ gap: 6 }}>
        <div className="row between">
          <span className="small muted" style={{ fontWeight: 500 }}>{formatDate()}</span>
          {weather && <span className="pill-info">{weather.temp}°C · {weather.label}</span>}
          {!weather && error && <span className="pill-info muted">Météo indisponible</span>}
        </div>
        <h1>Bonjour {name}</h1>
      </div>

      {count === 0 ? (
        <div className="card empty">
          <h2>Ta garde-robe est vide</h2>
          <p className="muted small" style={{ margin: 0 }}>Commence par prendre en photo quelques hauts, bas et paires de chaussures.</p>
          <Link className="btn primary" to="/ajouter"><Icon name="plus" size={18} />Ajouter un vêtement</Link>
        </div>
      ) : (
        <>
          <section className="section">
            <h2>Comment tu te sens aujourd'hui ?</h2>
            <div className="mood-grid">
              {MOODS.map((m) => (
                <button key={m.id} className={'chip soft' + (mood === m.id ? ' on' : '')} onClick={() => setMood(m.id)} aria-pressed={mood === m.id}>
                  <span className="dot" style={{ background: m.dot }} />{m.label}
                </button>
              ))}
            </div>
          </section>

          <section className="section">
            <h2>Pour quelle occasion ?</h2>
            <div className="row wrap">
              {OCCASIONS.map((o) => (
                <button key={o.id} className={'chip' + (occ === o.id ? ' on' : '')} onClick={() => setOcc(o.id)} aria-pressed={occ === o.id}>{o.label}</button>
              ))}
            </div>
          </section>

          <div className="stack" style={{ gap: 12 }}>
            <button className="btn primary block" style={{ height: 56 }} onClick={() => nav(`/suggestions?mood=${mood}&occ=${occ}`)}>
              <Icon name="sparkle" size={20} />Me proposer des tenues
            </button>
            <Link to="/creer" className="card row" style={{ gap: 14 }}>
              <span className="icon-btn" style={{ background: 'var(--accent-soft)', color: 'var(--accent)', borderRadius: 14 }}><Icon name="hanger" /></span>
              <span className="stack" style={{ gap: 2, flex: 1 }}>
                <strong>Composer moi-même</strong>
                <span className="small muted">Choisis chaque pièce à la main</span>
              </span>
              <Icon name="right" size={18} />
            </Link>
          </div>

          {recent && recent.length > 0 && (
            <section className="section">
              <h2 style={{ fontSize: 15, color: 'var(--mute)' }}>Porté récemment</h2>
              <div className="row" style={{ gap: 10, overflowX: 'auto' }}>
                {recent.map((it) => it && (
                  <Link key={it.id} to={`/vetement/${it.id}`} className="card" style={{ width: 72, height: 72, padding: 8, flexShrink: 0 }}>
                    <ItemImg item={it} className="fill" />
                  </Link>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
