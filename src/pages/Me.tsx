import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getSetting, setSetting } from '../lib/tryon';
import { resizeOnly } from '../lib/image';
import { Icon, Toast, useBlobUrl } from '../components/ui';

// Photo en pied utilisée pour l'essayage, et jeton Hugging Face facultatif
export default function Me() {
  const nav = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<Blob>();
  const [token, setToken] = useState('');
  const [toast, setToast] = useState<string>();
  const url = useBlobUrl(photo);

  useEffect(() => {
    getSetting<Blob>('personPhoto').then(setPhoto);
    getSetting<string>('hfToken').then((t) => setToken(t ?? ''));
  }, []);

  async function onFile(f?: File) {
    if (!f) return;
    const img = await resizeOnly(f);
    await setSetting('personPhoto', img);
    await setSetting('personVersion', Date.now());
    setPhoto(img);
    setToast('Photo enregistrée');
  }

  async function saveToken() {
    await setSetting('hfToken', token.trim());
    setToast(token.trim() ? 'Jeton enregistré' : 'Jeton retiré');
  }

  return (
    <div className="page no-tabbar">
      <div className="row">
        <button className="icon-btn" aria-label="Retour" onClick={() => nav(-1)}><Icon name="left" size={20} /></button>
        <h1 style={{ fontSize: 24 }}>Ma photo d'essayage</h1>
      </div>

      <div className="photo-zone" style={{ height: 380 }}>
        {url ? <img src={url} alt="Ma photo" style={{ maxHeight: '94%' }} /> : <span className="muted small">Pas encore de photo</span>}
      </div>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
      <button className="btn primary block" onClick={() => fileRef.current?.click()}>
        <Icon name="camera" size={20} />{photo ? 'Changer de photo' : 'Ajouter ma photo'}
      </button>

      <div className="card stack small" style={{ lineHeight: 1.5 }}>
        <strong>Pour un bon résultat</strong>
        <span className="muted">Photo de face, en pied ou au moins jusqu'aux genoux, bras le long du corps, bien éclairée, devant un fond simple. Porte un haut près du corps et uni. Format portrait.</span>
      </div>

      <div className="field">
        <span className="label">Jeton Hugging Face (facultatif)</span>
        <input className="input" value={token} onChange={(e) => setToken(e.target.value)} placeholder="hf_…" autoComplete="off" spellCheck={false} />
        <span className="small muted" style={{ lineHeight: 1.5 }}>
          Sans jeton, l'essayage utilise le petit quota gratuit des visiteurs anonymes. Avec un compte Hugging Face gratuit, le quota est un peu plus grand :
          crée un jeton en lecture dans les réglages de ton compte (Access Tokens) et colle-le ici. Il reste uniquement sur ce téléphone.
        </span>
        <button className="btn small" onClick={saveToken}>Enregistrer le jeton</button>
      </div>
      {toast && <Toast text={toast} onDone={() => setToast(undefined)} />}
    </div>
  );
}
