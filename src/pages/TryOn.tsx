import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { db } from '../db';
import { getSetting, QuotaError, tryOn, type TryOnProgress } from '../lib/tryon';
import type { Item } from '../types';
import { Icon, useBlobUrl } from '../components/ui';

type State =
  | { step: 'loading' }
  | { step: 'no-photo' }
  | { step: 'no-garment' }
  | { step: 'running'; progress: TryOnProgress }
  | { step: 'done'; image: Blob }
  | { step: 'error'; message: string; quota: boolean };

export default function TryOn() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [state, setState] = useState<State>({ step: 'loading' });
  const [seed, setSeed] = useState(42);
  const [garment, setGarment] = useState<Item>();
  const url = useBlobUrl(state.step === 'done' ? state.image : undefined);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const person = await getSetting<Blob>('personPhoto');
      if (!person) return setState({ step: 'no-photo' });
      // la démo ne gère que le haut du corps : on essaie la veste si elle est choisie, sinon le haut
      const id = Number(params.get('veste') || params.get('haut'));
      const g = id ? await db.items.get(id) : undefined;
      if (!g) return setState({ step: 'no-garment' });
      setGarment(g);
      const version = (await getSetting<number>('personVersion')) ?? 0;
      const key = `${version}-${g.id}-${seed}`;
      const cached = await db.tryons.where('key').equals(key).first();
      if (cached) return setState({ step: 'done', image: cached.image });
      setState({ step: 'running', progress: { label: 'Préparation…' } });
      try {
        const image = await tryOn(person, g, seed, (progress) => !cancelled && setState({ step: 'running', progress }));
        await db.tryons.add({ key, image, createdAt: Date.now() });
        if (!cancelled) setState({ step: 'done', image });
      } catch (e) {
        console.error(e);
        if (!cancelled) setState({ step: 'error', message: e instanceof Error ? e.message : String(e), quota: e instanceof QuotaError });
      }
    })();
    return () => { cancelled = true; };
  }, [params, seed]);

  return (
    <div className="page no-tabbar">
      <div className="row">
        <button className="icon-btn" aria-label="Retour" onClick={() => nav(-1)}><Icon name="left" size={20} /></button>
        <h1 style={{ fontSize: 24 }}>Essayage</h1>
      </div>

      {state.step === 'no-photo' && (
        <div className="card empty">
          <h2>Ajoute d'abord ta photo</h2>
          <p className="small muted" style={{ margin: 0 }}>Une photo de toi en pied, de face, sert de base à tous les essayages.</p>
          <Link className="btn primary" to="/moi">Ajouter ma photo</Link>
        </div>
      )}

      {state.step === 'no-garment' && (
        <div className="card empty">
          <h2>Choisis un haut ou une veste</h2>
          <p className="small muted" style={{ margin: 0 }}>L'essayage gratuit fonctionne pour le haut du corps uniquement.</p>
        </div>
      )}

      {(state.step === 'running' || state.step === 'loading') && (
        <div className="photo-zone" style={{ height: 460, flexDirection: 'column', gap: 16, padding: 24, textAlign: 'center' }}>
          <div className="spinner" aria-hidden="true" />
          <strong>{state.step === 'running' ? state.progress.label : 'Chargement…'}</strong>
          <span className="small muted">Compte 20 à 60 secondes. Tu peux laisser l'app ouverte en attendant.</span>
        </div>
      )}

      {state.step === 'done' && url && (
        <>
          <div className="tryon-result"><img src={url} alt={`Essayage : ${garment?.name ?? ''}`} /></div>
          <div className="row">
            <button className="btn" style={{ flex: 1 }} onClick={() => setSeed(seed + 1)}><Icon name="refresh" size={18} />Autre version</button>
            <button className="btn primary" style={{ flex: 1 }} onClick={() => nav(-1)}>Retour à la tenue</button>
          </div>
          <p className="small muted" style={{ margin: 0, lineHeight: 1.5 }}>
            Image générée par IA à partir de ta photo et de « {garment?.name} ». Le bas et les chaussures ne sont pas encore pris en compte.
          </p>
        </>
      )}

      {state.step === 'error' && (
        <div className="card empty">
          <h2>{state.quota ? 'Limite gratuite atteinte' : 'L\'essayage n\'a pas marché'}</h2>
          <p className="small muted" style={{ margin: 0, lineHeight: 1.5 }}>
            {state.quota
              ? 'Le quota gratuit du jour est épuisé. Réessaie plus tard, ou ajoute un jeton Hugging Face dans « Ma photo d\'essayage » pour un quota un peu plus grand.'
              : `Le service gratuit est peut-être occupé ou en pause. Réessaie dans quelques minutes. (${state.message})`}
          </p>
          <div className="row">
            <button className="btn small" onClick={() => setSeed(seed + 1000)}>Réessayer</button>
            <Link className="btn small primary" to="/moi">Ma photo</Link>
          </div>
        </div>
      )}
    </div>
  );
}
