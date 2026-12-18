// Marca de cada empresa dentro del punto de venta.
// El logo lo asigna el superadmin y llega en los ajustes (settings.logo):
//   null                  -> aún cargando (no se dibuja nada para evitar parpadeos)
//   ''                    -> sin logo: iniciales y nombre
//   'preset:dogos-mikes'  -> diseño integrado de Dogos Mike's (mascota y banner de siempre)
//   'data:image/...'      -> imagen subida por el superadmin
import { BrandBanner, MascotAvatar } from './BrandHero.jsx';
import { cx } from './ui.jsx';

/** Diseños integrados que el superadmin puede asignar. */
export const LOGO_PRESETS = [{ id: 'dogos-mikes', label: 'Dogos Mike’s' }];

export const presetOf = (logo) => (logo?.startsWith('preset:') ? logo.slice(7) : null);
export const isImageLogo = (logo) => !!logo?.startsWith('data:image/');

const initials = (name = '') =>
  name
    .replace(/['’]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('') || '·';

/** Ícono cuadrado/redondo de la empresa (barra lateral, tarjetas del superadmin). */
export function TenantAvatar({ logo, name, size = 56, className = '' }) {
  const box = { width: size, height: size };
  if (logo == null) return <div style={box} className={cx('shrink-0 rounded-full bg-slate-800', className)} />;
  if (presetOf(logo) === 'dogos-mikes') return <MascotAvatar size={size} className={cx('shrink-0', className)} />;
  if (isImageLogo(logo)) {
    return (
      <div style={box} className={cx('shrink-0 rounded-2xl bg-white p-1 grid place-items-center overflow-hidden', className)}>
        <img src={logo} alt={name} className="max-w-full max-h-full object-contain" />
      </div>
    );
  }
  return (
    <div style={{ ...box, fontSize: size * 0.38 }} className={cx('shrink-0 rounded-2xl bg-amber-400/15 text-amber-300 grid place-items-center font-black', className)}>
      {initials(name)}
    </div>
  );
}

/**
 * Banner de la empresa. Con el diseño integrado se dibuja exactamente el banner de siempre
 * (presetClassName); con imagen o sin logo, una franja con el logo y el nombre (className).
 */
export function TenantBanner({ logo, name, presetClassName = '', className = '', imgClassName = 'h-10' }) {
  if (logo == null) return null;
  if (presetOf(logo) === 'dogos-mikes') return <BrandBanner className={presetClassName} />;
  return (
    <div className={cx('flex items-center gap-3 min-w-0', className)}>
      {isImageLogo(logo) && <img src={logo} alt="" className={cx('shrink-0 w-auto object-contain rounded-xl bg-white p-1', imgClassName)} />}
      <p className="font-black truncate">{name}</p>
    </div>
  );
}
