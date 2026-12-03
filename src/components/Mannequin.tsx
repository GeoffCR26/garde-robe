import type { Item } from '../types';
import { ItemImg } from './ui';

// Silhouette neutre sur laquelle on superpose les photos détourées.
// Ordre des calques : bas, chaussures, haut, veste.
export function Mannequin({ haut, bas, chaussures, veste }: { haut?: Item; bas?: Item; chaussures?: Item; veste?: Item }) {
  return (
    <div className="mannequin" role="img" aria-label="Tenue sur la silhouette">
      <svg viewBox="0 0 200 420" aria-hidden="true">
        <g fill="#E2DED8">
          <circle cx="100" cy="38" r="22" />
          <rect x="92" y="56" width="16" height="18" rx="4" />
          <path d="M64 76 L136 76 L132 200 L68 200 Z" />
          <path d="M70 196 L98 196 L96 370 L76 370 Z" />
          <path d="M102 196 L130 196 L124 370 L104 370 Z" />
          <ellipse cx="86" cy="378" rx="14" ry="7" />
          <ellipse cx="114" cy="378" rx="14" ry="7" />
        </g>
        <g stroke="#E2DED8" strokeWidth="14" strokeLinecap="round">
          <path d="M66 84 L44 200" />
          <path d="M134 84 L156 200" />
        </g>
      </svg>
      <ItemImg item={bas} className="layer bas" />
      <ItemImg item={chaussures} className="layer chaussures" />
      <ItemImg item={haut} className="layer haut" />
      <ItemImg item={veste} className="layer veste" />
    </div>
  );
}
