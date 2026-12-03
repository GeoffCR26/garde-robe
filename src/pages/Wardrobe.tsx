import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, exportBackup, importBackup } from '../db';
import { CATEGORIES, type Category, type Item, type Outfit } from '../types';
import { Icon, ItemImg, Toast } from '../components/ui';
import { creatorLink } from './Suggestions';
import { FlatLay } from '../components/FlatLay';

export default function Wardrobe() {
  const [view, setView] = useState<'pieces' | 'tenues'>('pieces');
  const [cat, setCat] = useState<Category | 'tout'>('tout');
  const [q, setQ] = useState('');
  const [toast, setToast] = useState<string>();
  const fileRef = useRef<HTMLInputElement>(null);
  const items = useLiveQuery(() => db.items.orderBy('createdAt').reverse().toArray(), []);
  const outfits = useLiveQuery(() => db.outfits.orderBy('createdAt').reverse().toArray(), []);

  const needle = q.trim().toLowerCase();
  const shown = (items ?? []).filter(
    (i) => (cat === 'tout' || i.category === cat) && (!needle || `${i.name} ${i.colorName}`.toLowerCase().includes(needle))
  );
  const byId = new Map((items ?? []).map((i) => [i.id!, i]));

  async function backup() {
    const blob = await exportBackup();
    const file = new File([blob], `garde-robe-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] }).catch(() => {});
    else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      a.click();
    }
  }

  async function restore(file?: File) {
    if (!file || !confirm('Remplacer toute la garde-robe par cette sauvegarde ?')) return;
    try { await importBackup(file); setToast('Sauvegarde restaurée'); } catch { setToast('Fichier illisible'); }
  }

  return (
    <div className="page">
      <h1>Ma garde-robe</h1>
      <div className="segmented">
        <button className={view === 'pieces' ? 'on' : ''} onClick={() => setView('pieces')}>Pièces{items ? ` (${items.length})` : ''}</button>
        <button className={view === 'tenues' ? 'on' : ''} onClick={() => setView('tenues')}>Tenues{outfits ? ` (${outfits.length})` : ''}</button>
      </div>

      {view === 'pieces' && (
        <>
          <label className="row input" style={{ gap: 10 }}>
            <Icon name="search" size={18} />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher une pièce, une couleur…" aria-label="Rechercher"
              style={{ border: 'none', outline: 'none', background: 'transparent', flex: 1, fontSize: 16 }} />
          </label>
          <div className="row" style={{ overflowX: 'auto', paddingBottom: 2 }}>
            <button className={'chip' + (cat === 'tout' ? ' on' : '')} onClick={() => setCat('tout')}>Tout</button>
            {CATEGORIES.map((c) => (
              <button key={c.id} className={'chip' + (cat === c.id ? ' on' : '')} style={{ flexShrink: 0 }} onClick={() => setCat(c.id)}>{c.plural}</button>
            ))}
          </div>
          {items && shown.length === 0 && (
            <div className="empty muted small">{items.length ? 'Aucune pièce ne correspond.' : 'Appuie sur + pour ajouter ton premier vêtement.'}</div>
          )}
          <div className="masonry">
            {shown.map((it) => (
              <Link key={it.id} to={`/vetement/${it.id}`} className="tile">
                <ItemImg item={it} alt="" />
                <span className="name">{it.name}</span>
              </Link>
            ))}
          </div>
          <Link to={`/ajouter${cat !== 'tout' ? `?cat=${cat}` : ''}`} className="fab" aria-label="Ajouter un vêtement"><Icon name="plus" size={26} stroke={2.2} /></Link>
        </>
      )}

      {view === 'tenues' && (
        <div className="stack" style={{ gap: 12 }}>
          {outfits?.length === 0 && <div className="empty muted small">Les tenues enregistrées depuis l'onglet Créer apparaîtront ici.</div>}
          {outfits?.map((o) => <OutfitCard key={o.id} outfit={o} byId={byId} />)}
        </div>
      )}

      <Link to="/moi" className="card row" style={{ marginTop: 12, gap: 12 }}>
        <span className="icon-btn" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}><Icon name="camera" size={20} /></span>
        <span className="stack" style={{ gap: 2, flex: 1 }}><strong>Ma photo d'essayage</strong><span className="small muted">Pour voir les tenues sur toi</span></span>
        <Icon name="right" size={18} />
      </Link>
      <div className="row">
        <button className="btn small" style={{ flex: 1 }} onClick={backup}>Sauvegarder</button>
        <button className="btn small" style={{ flex: 1 }} onClick={() => fileRef.current?.click()}>Restaurer</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => restore(e.target.files?.[0])} />
      </div>
      {toast && <Toast text={toast} onDone={() => setToast(undefined)} />}
    </div>
  );
}

function OutfitCard({ outfit, byId }: { outfit: Outfit; byId: Map<number, Item> }) {
  const pieces = (['haut', 'bas', 'chaussures', 'veste'] as Category[])
    .map((c) => (outfit.pieces[c] !== undefined ? byId.get(outfit.pieces[c]!) : undefined));
  const [haut, bas, chaussures, veste] = pieces;
  return (
    <div className="card row" style={{ gap: 12 }}>
      <div style={{ width: 110, flexShrink: 0 }}>
        <FlatLay mini pieces={{ haut, bas, chaussures, veste }} />
      </div>
      <div style={{ flex: 1 }} />
      <div className="stack" style={{ gap: 6 }}>
        <Link to={creatorLink({ haut, bas, chaussures, veste })} className="btn small primary">Ouvrir</Link>
        <button className="btn small" style={{ background: '#fff' }} onClick={() => confirm('Supprimer cette tenue ?') && db.outfits.delete(outfit.id!)}>Supprimer</button>
      </div>
    </div>
  );
}
