// Logo "Dogos Mike's" en SVG (vectorial, nítido a cualquier tamaño).
// <Mascot />  -> solo la mascota (ícono / favicon)
// <Logo />    -> logo completo: mascota + "DOGOS MIKE'S" + leyenda

const FONT = "'Arial Black', 'Impact', 'Haettenschweiler', sans-serif";

export function Baseball({ x, y, r = 10 }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r} fill="#fff" stroke="#1f2937" strokeWidth={r * 0.12} />
      <path d={`M${-r * 0.55} ${-r * 0.8} Q${-r * 0.15} 0 ${-r * 0.55} ${r * 0.8}`} fill="none" stroke="#dc2626" strokeWidth={r * 0.12} strokeDasharray={`${r * 0.18} ${r * 0.12}`} />
      <path d={`M${r * 0.55} ${-r * 0.8} Q${r * 0.15} 0 ${r * 0.55} ${r * 0.8}`} fill="none" stroke="#dc2626" strokeWidth={r * 0.12} strokeDasharray={`${r * 0.18} ${r * 0.12}`} />
    </g>
  );
}

/** Mascota: dogo con gorra azul, guante y pelota. viewBox 0 0 200 200 */
export function MascotArt() {
  return (
    <g>
      {/* bat detrás */}
      <rect x="112" y="40" width="14" height="120" rx="7" transform="rotate(35 119 100)" fill="#b45309" stroke="#111" strokeWidth="4" />
      {/* pan trasero */}
      <rect x="58" y="62" width="84" height="128" rx="42" fill="#d97706" stroke="#111" strokeWidth="5" />
      {/* salchicha */}
      <rect x="72" y="38" width="56" height="148" rx="28" fill="#dc2626" stroke="#111" strokeWidth="5" />
      <rect x="80" y="48" width="10" height="70" rx="5" fill="#f87171" opacity=".7" />
      {/* mostaza */}
      <path d="M100 112 q-12 10 0 18 q12 8 0 18 q-12 8 0 18" fill="none" stroke="#111" strokeWidth="11" strokeLinecap="round" />
      <path d="M100 112 q-12 10 0 18 q12 8 0 18 q-12 8 0 18" fill="none" stroke="#facc15" strokeWidth="6" strokeLinecap="round" />
      {/* pan delantero (bordes) */}
      <path d="M58 120 v28 a42 42 0 0 0 84 0 v-28" fill="none" stroke="#111" strokeWidth="5" />
      <path d="M62 128 v20 a38 38 0 0 0 18 32" fill="none" stroke="#f59e0b" strokeWidth="7" strokeLinecap="round" />
      {/* ojos */}
      <ellipse cx="88" cy="74" rx="10" ry="13" fill="#fff" stroke="#111" strokeWidth="3.5" />
      <ellipse cx="112" cy="74" rx="10" ry="13" fill="#fff" stroke="#111" strokeWidth="3.5" />
      <circle cx="91" cy="77" r="5" fill="#111" />
      <circle cx="109" cy="77" r="5" fill="#111" />
      <circle cx="92.5" cy="75" r="1.6" fill="#fff" />
      <circle cx="110.5" cy="75" r="1.6" fill="#fff" />
      {/* sonrisa */}
      <path d="M86 94 q14 16 28 0 z" fill="#7f1d1d" stroke="#111" strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M93 100 q7 5 14 0" fill="#fb7185" />
      {/* gorra */}
      <path d="M70 58 q2 -34 30 -34 q28 0 30 34 z" fill="#1d4ed8" stroke="#111" strokeWidth="5" strokeLinejoin="round" />
      <path d="M68 58 h70 q10 0 10 7 h-80 z" fill="#1e3a8a" stroke="#111" strokeWidth="4.5" strokeLinejoin="round" />
      <circle cx="100" cy="25" r="4" fill="#1e3a8a" stroke="#111" strokeWidth="2.5" />
      <path d="M100 26 v30" stroke="#3b82f6" strokeWidth="3" />
      {/* guante con pelota */}
      <path d="M30 118 q-6 -30 14 -36 q22 -4 26 20 q2 18 -14 26 q-18 6 -26 -10 z" fill="#92400e" stroke="#111" strokeWidth="4.5" strokeLinejoin="round" />
      <Baseball x={48} y={104} r={12} />
      {/* tenis */}
      <ellipse cx="82" cy="192" rx="16" ry="7" fill="#111" />
      <ellipse cx="120" cy="192" rx="16" ry="7" fill="#111" />
      <path d="M72 190 h18 M110 190 h18" stroke="#facc15" strokeWidth="2.5" />
    </g>
  );
}

/** Ícono cuadrado/redondo con fondo amarillo, para menú lateral y favicon */
export function Mascot({ size = 48, className, round = true }) {
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} className={className} role="img" aria-label="Dogos Mike's">
      <defs>
        <clipPath id="mk-clip"><rect width="200" height="200" rx={round ? 100 : 40} /></clipPath>
      </defs>
      <g clipPath="url(#mk-clip)">
        <rect width="200" height="200" fill="#facc15" />
        <circle cx="170" cy="30" r="26" fill="#dc2626" opacity=".85" />
        <circle cx="22" cy="180" r="20" fill="#dc2626" opacity=".85" />
        <circle cx="185" cy="70" r="6" fill="#dc2626" />
        <g transform="translate(10 8) scale(.92)"><MascotArt /></g>
      </g>
      <rect x="3" y="3" width="194" height="194" rx={round ? 97 : 38} fill="none" stroke="#111" strokeWidth="6" />
    </svg>
  );
}

function VarsityText({ x, y, size, width, children }) {
  const common = { x, y, fontFamily: FONT, fontSize: size, fontWeight: 900, textAnchor: 'middle', letterSpacing: size * 0.02, ...(width ? { textLength: width, lengthAdjust: 'spacingAndGlyphs' } : {}) };
  return (
    <g>
      <text {...common} stroke="#111" strokeWidth={size * 0.26} strokeLinejoin="round">{children}</text>
      <text {...common} stroke="#fff" strokeWidth={size * 0.14} strokeLinejoin="round">{children}</text>
      <text {...common} fill="#dc2626">{children}</text>
    </g>
  );
}

/** Logo completo horizontal. viewBox 0 0 640 260 */
export function Logo({ className, tagline = true }) {
  return (
    <svg viewBox="0 0 640 260" className={className} role="img" aria-label="Dogos Mike's – Hamburguesas, Dogos, Papas">
      <rect x="4" y="4" width="632" height="252" rx="36" fill="#facc15" stroke="#111" strokeWidth="8" />
      {/* salpicaduras */}
      <g fill="#dc2626" opacity=".9">
        <circle cx="600" cy="40" r="34" /><circle cx="560" cy="22" r="10" /><circle cx="618" cy="92" r="8" />
        <circle cx="34" cy="226" r="28" /><circle cx="78" cy="242" r="9" /><circle cx="20" cy="180" r="6" />
      </g>
      <Baseball x={250} y={36} r={11} />
      <Baseball x={610} y={210} r={12} />
      <Baseball x={235} y={232} r={9} />
      {/* mascota */}
      <g transform="translate(18 30) scale(1.05)"><MascotArt /></g>
      {/* texto */}
      <VarsityText x={426} y={102} size={84}>DOGOS</VarsityText>
      <VarsityText x={426} y={180} size={72}>MIKE’S</VarsityText>
      {tagline && <Tagline x={226} y={206} w={398} h={44} />}
    </svg>
  );
}

/** Franja negra con la leyenda; el texto se ajusta al ancho para que siempre se lea completo. */
function Tagline({ x, y, w, h }) {
  const pad = h * 0.6;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={h / 2} fill="#111" stroke="#fff" strokeWidth="3" />
      <text
        x={x + w / 2} y={y + h * 0.7} textAnchor="middle" fontFamily={FONT} fontSize={h * 0.55} fill="#facc15"
        textLength={w - pad * 2} lengthAdjust="spacingAndGlyphs"
      >
        HAMBURGUESAS • DOGOS • PAPAS
      </text>
    </g>
  );
}

/** Banner horizontal para la parte superior en celular. viewBox 0 0 640 180 */
export function Banner({ className }) {
  return (
    <svg viewBox="0 0 640 180" className={className} preserveAspectRatio="xMidYMid meet" role="img" aria-label="Dogos Mike's – Hamburguesas, Dogos, Papas">
      <rect width="640" height="180" fill="#facc15" />
      <g fill="#dc2626" opacity=".9">
        <circle cx="620" cy="14" r="34" /><circle cx="580" cy="8" r="9" /><circle cx="632" cy="70" r="7" />
        <circle cx="8" cy="176" r="26" /><circle cx="48" cy="172" r="7" />
      </g>
      <Baseball x={196} y={24} r={10} />
      <Baseball x={612} y={160} r={10} />
      <g transform="translate(4 6) scale(.86)"><MascotArt /></g>
      <VarsityText x={406} y={94} size={64} width={420}>DOGOS MIKE’S</VarsityText>
      <Tagline x={186} y={118} w={440} h={50} />
    </svg>
  );
}

export default Logo;
