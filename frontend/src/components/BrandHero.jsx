// Portada de marca "Dogos Mike's" (pantalla de inicio de sesión).
// Usa la mascota original recortada (/brand/mascota.png) y una composición nueva:
// título estilo béisbol, insignias de Hamburguesas / Dogos / Papas, salpicaduras y pelotas.
import { Baseball } from './Logo.jsx';

const TITLE_FONT = "'Graduate', 'Arial Black', Impact, sans-serif";
const LABEL_FONT = "'Anton', 'Impact', 'Arial Narrow', sans-serif";
const MASCOT = '/brand/mascota.png';
const MASCOT_RATIO = 384 / 645; // ancho / alto del recorte

// ---------- Salpicadura de pintura (generada, siempre igual por semilla) ----------
function splatPath(r, seed) {
  let s = seed;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const n = 11;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r1 = r * (0.7 + rnd() * 0.3);
    pts.push([Math.cos(a) * r1, Math.sin(a) * r1]);
    const a2 = a + Math.PI / n;
    const r2 = rnd() < 0.45 ? r * (1.25 + rnd() * 0.55) : r * (0.8 + rnd() * 0.15);
    pts.push([Math.cos(a2) * r2, Math.sin(a2) * r2]);
  }
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const start = mid(pts[pts.length - 1], pts[0]);
  let d = `M${start[0].toFixed(1)} ${start[1].toFixed(1)}`;
  pts.forEach((p, i) => {
    const m = mid(p, pts[(i + 1) % pts.length]);
    d += ` Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${m[0].toFixed(1)} ${m[1].toFixed(1)}`;
  });
  return d + 'Z';
}

function Splat({ className, seed = 7, color = '#dc2626' }) {
  let s = seed * 3;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const drops = Array.from({ length: 7 }, (_, i) => {
    const a = (i / 7) * Math.PI * 2 + rnd();
    const dist = 62 + rnd() * 30;
    return { x: Math.cos(a) * dist, y: Math.sin(a) * dist, r: 2.5 + rnd() * 6 };
  });
  return (
    <svg viewBox="-100 -100 200 200" className={className} aria-hidden="true">
      <path d={splatPath(48, seed)} fill={color} />
      {drops.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={d.r} fill={color} />)}
    </svg>
  );
}

// ---------- Piezas de la composición ----------
function Title({ x, y1, y2, width, size, rotate = -4, single = false }) {
  const layer = (word, y, extra) => (
    <text x={x} y={y} fontFamily={TITLE_FONT} fontSize={size} textLength={width} lengthAdjust="spacingAndGlyphs" strokeLinejoin="round" {...extra}>
      {word}
    </text>
  );
  const word = (w, y) => (
    <g key={w}>
      {layer(w, y + 6, { fill: '#111', stroke: '#111', strokeWidth: size * 0.24, opacity: 0.35, transform: 'translate(4 0)' })}
      {layer(w, y, { fill: '#111', stroke: '#111', strokeWidth: size * 0.24 })}
      {layer(w, y, { fill: '#fff', stroke: '#fff', strokeWidth: size * 0.12 })}
      {layer(w, y, { fill: '#dc2626' })}
    </g>
  );
  return (
    <g transform={`rotate(${rotate} ${x + width / 2} ${single ? y1 : (y1 + y2) / 2})`}>
      {single ? word('DOGOS MIKE’S', y1) : <>{word('DOGOS', y1)}{word('MIKE’S', y2)}</>}
    </g>
  );
}

function Badge({ x, y, w, h = 52, rot = 0, emoji, text }) {
  return (
    <g transform={`rotate(${rot} ${x + w / 2} ${y + h / 2})`}>
      <rect x={x + 4} y={y + 5} width={w} height={h} rx={h / 2} fill="#111" opacity=".3" />
      <rect x={x} y={y} width={w} height={h} rx={h / 2} fill="#111" stroke="#fff" strokeWidth="3.5" />
      <circle cx={x + h / 2} cy={y + h / 2} r={h / 2 - 6} fill="#facc15" stroke="#dc2626" strokeWidth="3" />
      <text x={x + h / 2} y={y + h / 2 + 1} textAnchor="middle" dominantBaseline="central" fontSize={h * 0.4}>{emoji}</text>
      <text x={x + h + 2} y={y + h * 0.71} fontFamily={LABEL_FONT} fontSize={h * 0.54} fill="#facc15" letterSpacing="1"
        textLength={w - h - 20} lengthAdjust="spacingAndGlyphs">
        {text}
      </text>
    </g>
  );
}

function Mascot({ x, y, h }) {
  const w = h * MASCOT_RATIO;
  return (
    <g>
      <ellipse cx={x + w * 0.62} cy={y + h * 0.985} rx={w * 0.42} ry={h * 0.022} fill="#111" opacity=".28" />
      <image href={MASCOT} x={x} y={y} width={w} height={h} style={{ filter: 'drop-shadow(3px 5px 0 rgba(0,0,0,.25))' }} />
    </g>
  );
}

const ITEMS = [
  { emoji: '🍔', text: 'HAMBURGUESAS' },
  { emoji: '🌭', text: 'DOGOS' },
  { emoji: '🍟', text: 'PAPAS' },
];

/** Composición horizontal para celular. viewBox 400 x 380 */
function WideArt() {
  return (
    <svg viewBox="0 0 400 380" className="relative w-full h-full" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Dogos Mike's – Hamburguesas, Dogos, Papas">
      <Mascot x={214} y={60} h={312} />
      <Title x={14} y1={80} y2={150} width={198} size={60} />
      <Badge x={12} y={200} w={204} rot={-3} {...ITEMS[0]} />
      <Badge x={34} y={262} w={150} rot={2} {...ITEMS[1]} />
      <Badge x={18} y={322} w={150} rot={-2} {...ITEMS[2]} />
      <Baseball x={236} y={34} r={9} />
      <Baseball x={196} y={364} r={7} />
    </svg>
  );
}

/** Composición vertical para tablet / escritorio. viewBox 400 x 560 */
function TallArt() {
  return (
    <svg viewBox="0 0 400 560" className="relative w-full h-full" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Dogos Mike's – Hamburguesas, Dogos, Papas">
      <Mascot x={200} y={226} h={320} />
      <Title x={30} y1={108} y2={206} width={340} size={96} rotate={-3} />
      <Badge x={12} y={292} w={190} h={54} rot={-3} {...ITEMS[0]} />
      <Badge x={34} y={360} w={150} h={54} rot={2} {...ITEMS[1]} />
      <Badge x={18} y={428} w={150} h={54} rot={-2} {...ITEMS[2]} />
      <Baseball x={70} y={520} r={10} />
      <Baseball x={150} y={540} r={7} />
      <Baseball x={372} y={238} r={9} />
    </svg>
  );
}

/** Banner horizontal para la parte superior de la app en celular. viewBox 640 x 180 */
export function BrandBanner({ className = '' }) {
  return (
    <div className={`relative overflow-hidden bg-gradient-to-b from-[#ffe14d] via-[#fed602] to-[#fbbf24] ${className}`}>
      <div
        className="absolute inset-0 opacity-60"
        style={{ background: 'repeating-conic-gradient(from 0deg at 88% 60%, rgba(255,255,255,.35) 0deg 6deg, transparent 6deg 14deg)' }}
      />
      <Splat seed={11} className="absolute -top-8 -right-6 w-24 opacity-95" />
      <Splat seed={5} className="absolute -bottom-10 -left-8 w-20 opacity-95" />
      <svg viewBox="0 0 640 180" className="relative block w-full h-full" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Dogos Mike's – Hamburguesas, Dogos, Papas">
        <Title x={18} y1={80} y2={-1000} width={486} size={66} rotate={-2} single />
        <Badge x={14} y={112} w={204} h={46} rot={-2} {...ITEMS[0]} />
        <Badge x={230} y={112} w={128} h={46} rot={1.5} {...ITEMS[1]} />
        <Badge x={370} y={112} w={128} h={46} rot={-1.5} {...ITEMS[2]} />
        <Mascot x={526} y={4} h={170} />
      </svg>
    </div>
  );
}

/** Ícono redondo con la parte de arriba de la mascota (cara + guante). */
export function MascotAvatar({ size = 56, className = '' }) {
  return (
    <svg viewBox="0 0 360 360" width={size} height={size} className={className} role="img" aria-label="Dogos Mike's">
      <defs><clipPath id="avatar-clip"><circle cx="180" cy="180" r="174" /></clipPath></defs>
      <circle cx="180" cy="180" r="174" fill="#fed602" />
      <g clipPath="url(#avatar-clip)">
        <circle cx="330" cy="30" r="60" fill="#dc2626" />
        <image href={MASCOT} x={-20} y={8} width={384 * 1.02} height={645 * 1.02} />
      </g>
      <circle cx="180" cy="180" r="174" fill="none" stroke="#111" strokeWidth="12" />
    </svg>
  );
}

export default function BrandHero({ className = '' }) {
  return (
    <div className={`relative overflow-hidden bg-gradient-to-b from-[#ffe14d] via-[#fed602] to-[#fbbf24] ${className}`}>
      {/* rayos de sol detrás de la mascota */}
      <div
        className="absolute inset-0 opacity-60"
        style={{ background: 'repeating-conic-gradient(from 0deg at 72% 58%, rgba(255,255,255,.35) 0deg 7deg, transparent 7deg 16deg)' }}
      />
      <div className="absolute inset-0" style={{ background: 'radial-gradient(circle at 72% 58%, transparent 30%, rgba(251,191,36,.55) 85%)' }} />
      {/* salpicaduras */}
      <Splat seed={11} className="absolute -top-14 -right-12 w-56 md:w-80 opacity-95" />
      <Splat seed={5} className="absolute -bottom-16 -left-14 w-48 md:w-72 opacity-95" />
      <Splat seed={23} color="#b91c1c" className="absolute top-1/3 -left-8 w-16 md:w-24 opacity-80" />
      <Splat seed={31} color="#ef4444" className="absolute bottom-6 right-1/4 w-12 md:w-20 opacity-70" />

      <div className="relative h-full p-3 md:p-8">
        <div className="h-full md:hidden"><WideArt /></div>
        <div className="h-full hidden md:block"><TallArt /></div>
      </div>
    </div>
  );
}
