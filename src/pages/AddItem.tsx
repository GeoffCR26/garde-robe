import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { db } from '../db';
import { COLOR_SWATCHES, dominantColor, hasTransparency, removeBackground, resizeOnly, trimTransparent } from '../lib/image';
import { CATEGORIES, OCCASIONS, STYLES, WARMTHS, type Category, type Item, type Occasion, type Style, type Warmth } from '../types';
import { Icon, useBlobUrl } from '../components/ui';

type Status = { step: 'idle' } | { step: 'working'; label: string; progress?: number } | { step: 'done'; cut: boolean };

export default function AddItem() {
  const { id } = useParams();
  const editId = id ? Number(id) : undefined;
  const [params] = useSearchParams();
  const nav = useNavigate();
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const [image, setImage] = useState<Blob>();
  const [status, setStatus] = useState<Status>({ step: 'idle' });
  const [name, setName] = useState('');
  const [category, setCategory] = useState<Category>((params.get('cat') as Category) || 'haut');
  const [color, setColor] = useState('#9A9A9A');
  const [colorName, setColorName] = useState('gris');
  const [styles, setStyles] = useState<Style[]>([]);
  const [warmth, setWarmth] = useState<Warmth>('mi-saison');
  const [occasions, setOccasions] = useState<Occasion[]>([]);
  const url = useBlobUrl(image);

  useEffect(() => {
    if (!editId) return;
    db.items.get(editId).then((it) => {
      if (!it) return;
      setImage(it.image); setName(it.name); setCategory(it.category); setColor(it.color);
      setColorName(it.colorName); setStyles(it.styles); setWarmth(it.warmth); setOccasions(it.occasions);
      setStatus({ step: 'done', cut: true });
    });
  }, [editId]);

  async function onFile(file?: File) {
    if (!file) return;
    let result: Blob;
    let cut = true;
    try {
      if (await hasTransparency(file)) {
        setStatus({ step: 'working', label: 'Recadrage…' });
        result = await trimTransparent(file);
      } else {
        setStatus({ step: 'working', label: 'Détourage en cours…' });
        const png = await removeBackground(file, (p) =>
          setStatus({ step: 'working', label: 'Téléchargement du modèle de détourage (première fois seulement)…', progress: p })
        );
        setStatus({ step: 'working', label: 'Recadrage…' });
        result = await trimTransparent(png);
      }
    } catch (e) {
      console.error(e);
      cut = false;
      result = await resizeOnly(file);
    }
    const dc = await dominantColor(result);
    setImage(result);
    setColor(dc.color);
    setColorName(dc.name);
    setStatus({ step: 'done', cut });
  }

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  async function save() {
    if (!image) return;
    const data: Item = {
      name: name.trim() || `${CATEGORIES.find((c) => c.id === category)!.label} ${colorName}`,
      category, image, color, colorName, styles, warmth, occasions,
      createdAt: Date.now()
    };
    if (editId) {
      const { createdAt: _keep, ...changes } = data;
      await db.items.update(editId, changes);
    } else await db.items.add(data);
    nav(-1);
  }

  async function remove() {
    if (!editId || !confirm('Supprimer ce vêtement de la garde-robe ?')) return;
    await db.items.delete(editId);
    nav('/garde-robe');
  }

  return (
    <div className="page no-tabbar">
      <div className="row">
        <button className="icon-btn" aria-label="Fermer" onClick={() => nav(-1)}><Icon name="close" size={20} /></button>
        <h1 style={{ fontSize: 24 }}>{editId ? 'Modifier' : 'Nouveau vêtement'}</h1>
      </div>

      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onFile(e.target.files?.[0])} />
      <input ref={galleryRef} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />

      {status.step === 'idle' && (
        <div className="card stack" style={{ padding: 20 }}>
          <div className="row" style={{ gap: 10 }}>
            <button className="btn primary" style={{ flex: 1 }} onClick={() => cameraRef.current?.click()}><Icon name="camera" size={20} />Photo</button>
            <button className="btn" style={{ flex: 1, background: '#fff' }} onClick={() => galleryRef.current?.click()}><Icon name="image" size={20} />Galerie</button>
          </div>
          <p className="small muted" style={{ margin: 0, lineHeight: 1.5 }}>
            Pose le vêtement à plat ou sur un cintre, devant un fond uni. Le fond est retiré automatiquement.
            Astuce iPhone : dans Photos, un appui long sur le vêtement puis « Partager » et « Enregistrer l'image » donne une image déjà détourée.
          </p>
        </div>
      )}

      {status.step === 'working' && (
        <div className="photo-zone" style={{ flexDirection: 'column', gap: 14, padding: 24 }}>
          <strong style={{ textAlign: 'center' }}>{status.label}</strong>
          <div className="progress"><div style={{ width: `${Math.round((status.progress ?? 0.5) * 100)}%` }} /></div>
        </div>
      )}

      {status.step === 'done' && url && (
        <>
          <div className="photo-zone">
            <img src={url} alt="Vêtement" />
            {!editId && (
              <span className="badge">
                {status.cut ? <><span style={{ color: 'var(--ok)', display: 'flex' }}><Icon name="check" size={14} stroke={2.6} /></span>Fond retiré</> : 'Fond conservé'}
              </span>
            )}
            <button className="btn small redo" style={{ background: '#fff' }} onClick={() => setStatus({ step: 'idle' })}>Reprendre</button>
          </div>

          <label className="field">
            <span className="label">Nom</span>
            <input className="input" value={name} placeholder={`${CATEGORIES.find((c) => c.id === category)!.label} ${colorName}`} onChange={(e) => setName(e.target.value)} />
          </label>

          <div className="field">
            <span className="label">Catégorie</span>
            <div className="row wrap">
              {CATEGORIES.map((c) => (
                <button key={c.id} className={'chip' + (category === c.id ? ' on' : '')} onClick={() => setCategory(c.id)}>{c.label}</button>
              ))}
            </div>
          </div>

          <div className="field">
            <span className="label">Couleur · {colorName}</span>
            <div className="swatches">
              {COLOR_SWATCHES.map(([n, h]) => (
                <button key={n} aria-label={n} className={'swatch' + (colorName === n ? ' on' : '')} style={{ background: h }}
                  onClick={() => { setColorName(n); setColor(h); }} />
              ))}
            </div>
          </div>

          <div className="field">
            <span className="label">Style</span>
            <div className="row wrap">
              {STYLES.map((s) => (
                <button key={s.id} className={'chip soft' + (styles.includes(s.id) ? ' on' : '')} onClick={() => setStyles(toggle(styles, s.id))}>{s.label}</button>
              ))}
            </div>
          </div>

          <div className="field">
            <span className="label">Chaleur</span>
            <div className="segmented">
              {WARMTHS.map((w) => (
                <button key={w.id} className={warmth === w.id ? 'on' : ''} onClick={() => setWarmth(w.id)}>{w.label}</button>
              ))}
            </div>
          </div>

          <div className="field">
            <span className="label">Occasions</span>
            <div className="row wrap">
              {OCCASIONS.map((o) => (
                <button key={o.id} className={'chip' + (occasions.includes(o.id) ? ' on' : '')} onClick={() => setOccasions(toggle(occasions, o.id))}>{o.label}</button>
              ))}
            </div>
          </div>

          <button className="btn primary block" onClick={save}>{editId ? 'Enregistrer' : 'Ajouter à ma garde-robe'}</button>
          {editId && (
            <button className="btn block" style={{ color: 'var(--accent)' }} onClick={remove}><Icon name="trash" size={18} />Supprimer</button>
          )}
        </>
      )}
    </div>
  );
}
