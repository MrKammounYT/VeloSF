import { teinteHex } from './commun';

/*
 * Illustrations dessinées en SVG à partir des données réelles :
 * le vélo prend la couleur et la forme de son type (Ville, VTT, Électrique),
 * la station montre ses bornes occupées ou libres.
 */

const ENCRE = '#1f1b16';
const JANTE = '#a49e93';
const CONTOUR = 'rgba(31,27,22,.28)';

type Taille = 's' | 'm' | 'l';
const LARGEUR: Record<Taille, number> = { s: 52, m: 140, l: 260 };

function Roue({ cx, cy, r, vtt }: { cx: number; cy: number; r: number; vtt?: boolean }) {
  const rayons = [0, 45, 90, 135].map((a) => {
    const t = (a * Math.PI) / 180;
    return <line key={a} x1={cx - Math.cos(t) * (r - 3)} y1={cy - Math.sin(t) * (r - 3)} x2={cx + Math.cos(t) * (r - 3)} y2={cy + Math.sin(t) * (r - 3)} />;
  });
  return (
    <g>
      <g stroke={JANTE} strokeWidth={0.8}>{rayons}</g>
      <circle cx={cx} cy={cy} r={r - 2.5} fill="none" stroke={JANTE} strokeWidth={1.2} />
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={ENCRE} strokeWidth={vtt ? 4.5 : 3} />
      {vtt && <circle cx={cx} cy={cy} r={r + 1.6} fill="none" stroke={ENCRE} strokeWidth={1.6} strokeDasharray="1.6 2.4" />}
      <circle cx={cx} cy={cy} r={1.8} fill={ENCRE} />
    </g>
  );
}

/** Vélo de profil, dans sa couleur réelle. Le type change le cadre et les accessoires. */
export function VeloIllustration({ type, couleur, taille = 'm', titre }: { type: string; couleur: string; taille?: Taille; titre?: string }) {
  const teinte = teinteHex(couleur) ?? '#8a847a';
  const t = type.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const vtt = t.includes('vtt');
  const electrique = t.startsWith('elec');
  const ville = !vtt && !electrique;

  // Points du cadre
  const arriere = { x: 28, y: 52 }, avant = { x: 94, y: 52 }, pedalier = { x: 56, y: 54 };
  const selle = { x: 47, y: 25 }, douille = { x: 84, y: 24 }, douilleBas = { x: 81, y: 33 };
  const cadre = ville
    ? `M${arriere.x} ${arriere.y} L${pedalier.x} ${pedalier.y} L${selle.x} ${selle.y} L${arriere.x} ${arriere.y} M${pedalier.x} ${pedalier.y} C66 52 74 44 ${douilleBas.x} ${douilleBas.y} L${douille.x} ${douille.y}`
    : `M${arriere.x} ${arriere.y} L${pedalier.x} ${pedalier.y} L${selle.x} ${selle.y} L${arriere.x} ${arriere.y} M${pedalier.x} ${pedalier.y} L${douilleBas.x} ${douilleBas.y} L${douille.x} ${douille.y} L${selle.x + 2} ${selle.y + 3}`;
  const fourche = `M${douilleBas.x} ${douilleBas.y} L${avant.x} ${avant.y}`;
  const l = LARGEUR[taille];

  return (
    <svg className={`velo-ill ${taille}`} viewBox="0 0 122 76" width={l} height={(l * 76) / 122} role="img"
      aria-label={titre ?? `Vélo ${type} ${couleur.toLowerCase()}`}>
      {/* Ombre au sol */}
      <ellipse cx="61" cy="72" rx="44" ry="2.6" fill="rgba(31,27,22,.08)" />
      <Roue cx={arriere.x} cy={arriere.y} r={18} vtt={vtt} />
      <Roue cx={avant.x} cy={avant.y} r={18} vtt={vtt} />

      {/* Garde-boue (ville) */}
      {ville && (
        <g fill="none" stroke={ENCRE} strokeWidth={1.6} strokeLinecap="round" opacity={0.75}>
          <path d="M10 46 A21 21 0 0 1 44 36" />
          <path d="M80 34 A21 21 0 0 1 113 48" />
        </g>
      )}

      {/* Cadre : contour sombre puis couleur, lisible même pour un vélo blanc */}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d={cadre} stroke={CONTOUR} strokeWidth={vtt ? 6.5 : 5.5} />
        <path d={fourche} stroke={CONTOUR} strokeWidth={vtt ? 6 : 4.5} />
        <path d={cadre} stroke={teinte} strokeWidth={vtt ? 4.5 : 3.6} />
        <path d={fourche} stroke={teinte} strokeWidth={vtt ? 4 : 2.8} />
      </g>
      {vtt && <path d={`M${douilleBas.x + 1.5} ${douilleBas.y + 2} L${avant.x - 3} ${avant.y - 9}`} stroke={ENCRE} strokeWidth={1.4} strokeLinecap="round" />}

      {/* Batterie et moteur (électrique) */}
      {electrique && (
        <g>
          <rect x="62" y="38" width="17" height="7" rx="2.5" transform="rotate(-38 70 41)" fill={ENCRE} />
          <rect x="65" y="39.6" width="4" height="3.6" rx="1" transform="rotate(-38 70 41)" fill="#7fb07a" />
          <circle cx={arriere.x} cy={arriere.y} r={5.5} fill={ENCRE} />
        </g>
      )}

      {/* Pédalier */}
      <circle cx={pedalier.x} cy={pedalier.y} r={5} fill="none" stroke={ENCRE} strokeWidth={1.8} />
      <path d={`M${pedalier.x} ${pedalier.y} l5 7 h4`} stroke={ENCRE} strokeWidth={1.8} fill="none" strokeLinecap="round" />

      {/* Tige de selle et selle */}
      <path d={`M${selle.x} ${selle.y} L${selle.x - 2} ${selle.y - 8}`} stroke={ENCRE} strokeWidth={2} strokeLinecap="round" />
      <path d={`M${selle.x - 10} ${selle.y - 9} Q${selle.x - 2} ${selle.y - 12} ${selle.x + 5} ${selle.y - 9}`} stroke={ENCRE} strokeWidth={3.2} fill="none" strokeLinecap="round" />

      {/* Potence et guidon */}
      {ville || electrique ? (
        <path d={`M${douille.x} ${douille.y} L${douille.x - 1} ${douille.y - 9} Q${douille.x - 9} ${douille.y - 11} ${douille.x - 12} ${douille.y - 6}`}
          stroke={ENCRE} strokeWidth={2.2} fill="none" strokeLinecap="round" />
      ) : (
        <path d={`M${douille.x} ${douille.y} L${douille.x + 1} ${douille.y - 6} M${douille.x - 5} ${douille.y - 6} L${douille.x + 7} ${douille.y - 6}`}
          stroke={ENCRE} strokeWidth={2.4} fill="none" strokeLinecap="round" />
      )}

      {/* Panier (ville) */}
      {ville && (
        <g stroke={ENCRE} strokeWidth={1.3} fill="none" strokeLinejoin="round">
          <path d="M90 14 h16 l-2 12 h-12 z" fill="rgba(255,255,255,.6)" />
          <path d="M95 14 l-1 12 M100 14 l-.5 12 M90.8 20 h14.6" />
          <path d="M86 18 L90 17" />
        </g>
      )}
    </svg>
  );
}

/**
 * Station vue de face : une borne totem puis une place par vélo.
 * Bleu : vélo disponible · ambre : vélo hors service · poteau seul : place libre.
 */
export function StationIllustration({ capacite, velos, disponibles, nom }: { capacite: number; velos: number; disponibles: number; nom: string }) {
  const pas = 12;
  const largeur = 30 + capacite * pas + 6;
  return (
    <svg className="station-ill" viewBox={`0 0 ${largeur} 64`} preserveAspectRatio="xMinYMid meet" role="img"
      aria-label={`${nom} : ${velos} vélo(s) sur ${capacite} places, dont ${disponibles} disponible(s)`}>
      {/* Sol */}
      <rect x="0" y="54" width={largeur} height="2" rx="1" fill="rgba(31,27,22,.12)" />
      {/* Borne totem */}
      <rect x="4" y="10" width="16" height="44" rx="3" fill="#1f1b16" />
      <rect x="7" y="14" width="10" height="8" rx="1.5" fill="#1e4f8f" />
      <path d="M9.2 16.4 L12 20 L14.8 16.4" stroke="#fff" strokeWidth="1.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="9" y="27" width="6" height="2" rx="1" fill="rgba(255,255,255,.35)" />
      {/* Places */}
      {Array.from({ length: capacite }, (_, i) => {
        const x = 30 + i * pas;
        const etat = i < disponibles ? 'v' : i < velos ? 'p' : 'l';
        const couleur = etat === 'v' ? '#1e4f8f' : '#d9932b';
        return (
          <g key={i}>
            {etat !== 'l' && (
              <g>
                {/* Vélo vu de face : roue, guidon, selle */}
                <rect x={x + 3.2} y="30" width="3.6" height="24" rx="1.8" fill="#1f1b16" />
                <rect x={x + 4} y="22" width="2" height="12" rx="1" fill={couleur} />
                <path d={`M${x} 22 h10`} stroke="#1f1b16" strokeWidth="1.6" strokeLinecap="round" />
                <rect x={x + 2.5} y="17" width="5" height="2.4" rx="1.2" fill="#1f1b16" />
              </g>
            )}
            {/* Poteau de borne */}
            <rect x={x + 2} y="44" width="6" height="10" rx="1.5" fill={etat === 'l' ? '#c9c3b8' : '#8f887d'} />
          </g>
        );
      })}
    </svg>
  );
}
