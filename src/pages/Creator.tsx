import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, markWorn } from '../db';
import { CATEGORIES, type Category, type Item } from '../types';
import { Icon, ItemImg, Toast } from '../components/ui';
import { FlatLay } from '../components/FlatLay';

type Selection = Partial<Record<Category, number>>;
const TABS: Category[] = ['haut', 'bas', 'chaussures', 'veste'];
const ZONES: { cat: Category; top: string; label: string }[] = [
  { cat: 'haut', top: '23%', label: 'le haut' },
  { cat: 'bas', top: '62%', label: 'le bas' },
  { cat: 'chaussures', top: '89%', label: 'les chaussures' }
];

export default function Creator() {
  const [params] = useSearchParams();
  const items = useLiveQuery(() => db.items.orderBy('createdAt').reverse().toArray(), []);
  const [sel, setSel] = useState<Selection>({});
  const [tab, setTab] = useState<Category>('haut');
  const [toast, setToast] = useState<string>();
  const touchX = useRef<number | null>(null);
  const nav = useNavigate();

  const byCat = useMemo(() => {
    const m: Record<string, Item[]> = {};
    for (const it of items ?? []) (m[it.category] ??= []).push(it);
    return m;
  }, [items]);

  // Sélection de départ : celle passée dans l'URL (depuis une suggestion) ou la première pièce de chaque catégorie
  useEffect(() => {
    if (!items) return;
    const s: Selection = {};
    for (const c of ['haut', 'bas', 'chaussures'] as Category[]) s[c] = byCat[c]?.[0]?.id;
    for (const c of TABS) {
      const v = params.get(c);
      if (v) s[c] = Number(v);
    }
    setSel(s);
  }, [items === undefined, params.toString()]); // eslint-disable-line react-hooks/exhaustive-deps

  const get = (c: Category) => (sel[c] !== undefined ? byCat[c]?.find((i) => i.id === sel[c]) : undefined);

  function step(c: Category, d: number) {
    const list = byCat[c] ?? [];
    if (!list.length) return;
    const idx = list.findIndex((i) => i.id === sel[c]);
    const next = list[(idx + d + list.length) % list.length];
    setSel({ ...sel, [c]: next.id });
    setTab(c);
  }

  function shuffle() {
    const s: Selection = {};
    for (const c of TABS) {
      const list = byCat[c] ?? [];
      if (!list.length || (c === 'veste' && Math.random() < 0.5)) continue;
      s[c] = list[Math.floor(Math.random() * list.length)].id;
    }
    setSel(s);
  }

  async function save() {
    await db.outfits.add({ pieces: sel, createdAt: Date.now() });
    setToast('Tenue enregistrée');
  }

  async function wear() {
    await markWorn(Object.values(sel).filter((v): v is number => v !== undefined));
    setToast('C\'est noté, bonne journée !');
  }

  const current = byCat[tab] ?? [];

  return (
    <div className="page" style={{ gap: 14 }}>
      <div className="row between">
        <h1>Ma tenue</h1>
        <div className="row">
          <button className="icon-btn" aria-label="Tenue aléatoire" onClick={shuffle}><Icon name="shuffle" size={19} /></button>
          <button className="icon-btn" aria-label="Je la porte aujourd'hui" onClick={wear}><Icon name="check" size={19} /></button>
          <button className="btn small primary" onClick={save}>Enregistrer</button>
        </div>
      </div>

      <div
        className="board-wrap"
        onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          touchX.current = null;
          if (Math.abs(dx) > 45) step(tab, dx < 0 ? 1 : -1);
        }}
      >
        <FlatLay
          pieces={{ haut: get('haut'), bas: get('bas'), chaussures: get('chaussures'), veste: get('veste') }}
          active={tab}
          onPick={(c) => setTab(c)}
        />
        {ZONES.map((z) => (
          <div key={z.cat}>
            <button className="icon-btn arrow left" style={{ top: `calc(${z.top} - 19px)` }} aria-label={`Précédent pour ${z.label}`} onClick={() => step(z.cat, -1)}><Icon name="left" size={18} /></button>
            <button className="icon-btn arrow right" style={{ top: `calc(${z.top} - 19px)` }} aria-label={`Suivant pour ${z.label}`} onClick={() => step(z.cat, 1)}><Icon name="right" size={18} /></button>
          </div>
        ))}
      </div>

      <button
        className="btn primary block"
        disabled={!get('haut') && !get('veste')}
        onClick={() => {
          const p = new URLSearchParams();
          for (const c of ['haut', 'veste', 'bas'] as Category[]) if (sel[c] !== undefined) p.set(c, String(sel[c]));
          nav(`/essayage?${p}`);
        }}
      >
        <Icon name="sparkle" size={19} />Essayer sur moi
      </button>

      <div className="row" style={{ gap: 6, overflowX: 'auto' }}>
        {TABS.map((c) => (
          <button key={c} className={'chip' + (tab === c ? ' on' : '')} style={{ flex: 1, justifyContent: 'center', padding: '0 10px' }} onClick={() => setTab(c)}>
            {CATEGORIES.find((x) => x.id === c)!.plural}
          </button>
        ))}
      </div>

      <div className="picker">
        {tab === 'veste' && (
          <button className={'pick none' + (sel.veste === undefined ? ' on' : '')} onClick={() => setSel({ ...sel, veste: undefined })}>Aucune</button>
        )}
        {current.map((it) => (
          <button key={it.id} className={'pick' + (sel[tab] === it.id ? ' on' : '')} onClick={() => setSel({ ...sel, [tab]: it.id })} aria-pressed={sel[tab] === it.id}>
            <ItemImg item={it} alt="" />
            <span>{it.name}</span>
          </button>
        ))}
        <Link to={`/ajouter?cat=${tab}`} className="pick add" aria-label="Ajouter un vêtement">
          <Icon name="plus" size={20} />Ajouter
        </Link>
      </div>
      {toast && <Toast text={toast} onDone={() => setToast(undefined)} />}
    </div>
  );
}
