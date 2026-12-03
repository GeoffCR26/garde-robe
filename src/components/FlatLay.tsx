import type { Category, Item } from '../types';
import { ItemImg } from './ui';

// Tenue « à plat » : les pièces détourées sont posées sur une carte, façon moodboard.
// Positions en % de la carte. Deux dispositions : avec ou sans veste.
type Slot = { left: number; top: number; width: number; height: number; rotate: number };

const SANS_VESTE: Partial<Record<Category, Slot>> = {
  haut: { left: 20, top: 3, width: 60, height: 40, rotate: -2 },
  bas: { left: 26, top: 40, width: 48, height: 45, rotate: 1.5 },
  chaussures: { left: 31, top: 82, width: 38, height: 15, rotate: -3 }
};

const AVEC_VESTE: Partial<Record<Category, Slot>> = {
  veste: { left: 12, top: 4, width: 42, height: 40, rotate: -4 },
  haut: { left: 50, top: 6, width: 38, height: 36, rotate: 3 },
  bas: { left: 27, top: 41, width: 46, height: 44, rotate: 1 },
  chaussures: { left: 31, top: 82, width: 38, height: 15, rotate: -3 }
};

const ORDER: Category[] = ['bas', 'chaussures', 'haut', 'veste'];
const EMPTY_LABEL: Partial<Record<Category, string>> = { haut: 'un haut', bas: 'un bas', chaussures: 'des chaussures' };

export function FlatLay({
  pieces, active, onPick, mini = false
}: {
  pieces: Partial<Record<Category, Item | undefined>>;
  active?: Category;
  onPick?: (c: Category) => void;
  mini?: boolean;
}) {
  const layout = pieces.veste ? AVEC_VESTE : SANS_VESTE;
  return (
    <div className={'flatlay' + (mini ? ' mini' : '')} role="img" aria-label="Tenue">
      {ORDER.map((c) => {
        const slot = layout[c];
        if (!slot) return null;
        const it = pieces[c];
        const style = {
          left: `${slot.left}%`, top: `${slot.top}%`, width: `${slot.width}%`, height: `${slot.height}%`,
          transform: `rotate(${slot.rotate}deg)`
        };
        if (!it) {
          if (mini || !EMPTY_LABEL[c]) return null;
          return (
            <button key={c} className="slot empty" style={style} onClick={() => onPick?.(c)}>
              Choisis {EMPTY_LABEL[c]}
            </button>
          );
        }
        return (
          <button
            key={c}
            className={'slot' + (active === c && !mini ? ' active' : '')}
            style={style}
            onClick={() => onPick?.(c)}
            tabIndex={mini ? -1 : 0}
            aria-label={it.name}
          >
            {/* la clé force l'animation d'apparition à chaque changement de pièce */}
            <ItemImg key={it.id} item={it} className="piece" alt="" />
          </button>
        );
      })}
    </div>
  );
}
