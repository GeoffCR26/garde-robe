import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { db } from '../db';
import ReactCrop, { convertToPixelCrop, type Crop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import { COLOR_SWATCHES, cropBlob, dominantColor, hasTransparency, removeBackground, resizeOnly, trimTransparent } from '../lib/image';
import { isolateWornGarment } from '../lib/segment';
import { CATEGORIES, OCCASIONS, STYLES, WARMTHS, type Category, type Item, type Occasion, type Style, type Warmth } from '../types';
import { Icon, useBlobUrl } from '../components/ui';

type Status =
  | { step: 'idle' }
  | { step: 'crop'; file: File; url: string }
  | { step: 'working'; label: string; progress?: number }
  | { step: 'done'; cut: boolean };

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
  const [crop, setCrop] = useState<Crop>({ unit: '%', x: 4, y: 4, width: 92, height: 92 });
  const [worn, setWorn] = useState(false);
  const cropImgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (!editId) return;
    db.items.get(editId).then((it) => {
      if (!it) return;
      setImage(it.image); setName(it.name); setCategory(it.category); setColor(it.color);
      setColorName(it.colorName); setStyles(it.styles); setWarmth(it.warmth); setOccasions(it.occasions);
      setStatus({ step: 'done', cut: true });
    });
  }, [editId]);

  // 1. Choix de la photo : on passe par l'étape de recadrage
  function onFile(file?: File) {
    if (!file) return;
    setCrop({ unit: '%', x: 4, y: 4, width: 92, height: 92 });
    setStatus({ step: 'crop', file, url: URL.createObjectURL(file) });
  }

  // 2. Recadrage validé : détourage ou isolation du vêtement porté
  async function process() {
    if (status.step !== 'crop' || !cropImgRef.current) return;
    const { file, url: src } = status;
    const img = cropImgRef.current;
    const px = convertToPixelCrop(crop, img.naturalWidth, img.naturalHeight);
    const rect = px.width > 10 && px.height > 10 ? px : { x: 0, y: 0, width: img.naturalWidth, height: img.naturalHeight };
    URL.revokeObjectURL(src);
    let result: Blob;
    let cut = true;
    try {
      const alpha = await hasTransparency(file);
      const cropped = await cropBlob(file, rect, alpha);
      if (alpha) {
        setStatus({ step: 'working', label: 'Recadrage…' });
        result = await trimTransparent(cropped);
      } else {
        let isolated: Blob | null = null;
        if (worn) {
          setStatus({ step: 'working', label: 'Recherche du vêtement sur la photo…' });
          isolated = await isolateWornGarment(cropped, category, (p) =>
            setStatus({ step: 'working', label: 'Téléchargement du modèle (première fois seulement)…', progress: p })
          );
        }
        if (!isolated) {
          setStatus({ step: 'working', label: 'Détourage en cours…' });
          isolated = await removeBackground(cropped, (p) =>
            setStatus({ step: 'working', label: 'Téléchargement du modèle de détourage (première fois seulement)…', progress: p })
          );
        }
        setStatus({ step: 'working', label: 'Recadrage…' });
        result = await trimTransparent(isolated);
      }
    } catch (e) {
      console.error(e);
      cut = false;
      result = await resizeOnly(await cropBlob(file, rect, false));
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

      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
      <input ref={galleryRef} type="file" accept="image/*" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />

      {status.step === 'idle' && (
        <div className="card stack" style={{ padding: 20 }}>
          <div className="row" style={{ gap: 10 }}>
            <button className="btn primary" style={{ flex: 1 }} onClick={() => cameraRef.current?.click()}><Icon name="camera" size={20} />Photo</button>
            <button className="btn" style={{ flex: 1, background: '#fff' }} onClick={() => galleryRef.current?.click()}><Icon name="image" size={20} />Galerie</button>
          </div>
          <p className="small muted" style={{ margin: 0, lineHeight: 1.5 }}>
            Pour un beau rendu, photographie le vêtement à plat ou sur un cintre, devant un fond uni, ou utilise la photo du site où il a été acheté. Le fond est retiré automatiquement.
            Astuce iPhone : dans Photos, un appui long sur le vêtement puis « Partager » et « Enregistrer l'image » donne une image déjà détourée.
          </p>
        </div>
      )}

      {status.step === 'crop' && (
        <>
          <p className="small muted" style={{ margin: 0 }}>Encadre uniquement le vêtement, sans le reste de l'écran ou de la pièce.</p>
          <div className="crop-zone">
            <ReactCrop crop={crop} onChange={(_, pc) => setCrop(pc)} keepSelection ruleOfThirds>
              <img ref={cropImgRef} src={status.url} alt="Photo à recadrer" />
            </ReactCrop>
          </div>
          <div className="field">
            <span className="label">Catégorie</span>
            <div className="row wrap">
              {CATEGORIES.map((c) => (
                <button key={c.id} className={'chip' + (category === c.id ? ' on' : '')} onClick={() => setCategory(c.id)}>{c.label}</button>
              ))}
            </div>
          </div>
          <div className="field">
            <span className="label">Sur la photo, le vêtement est…</span>
            <div className="segmented">
              <button className={!worn ? 'on' : ''} onClick={() => setWorn(false)}>Seul (à plat, cintre)</button>
              <button className={worn ? 'on' : ''} onClick={() => setWorn(true)}>Porté par quelqu'un</button>
            </div>
          </div>
          <div className="row">
            <button className="btn" style={{ flex: 1 }} onClick={() => { URL.revokeObjectURL(status.url); setStatus({ step: 'idle' }); }}>Annuler</button>
            <button className="btn primary" style={{ flex: 2 }} onClick={process}>Valider</button>
          </div>
        </>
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
