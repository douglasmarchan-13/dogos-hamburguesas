// Marca de la plataforma: "Comanda Systems", solo texto.
// Se usa donde todavía no hay una empresa (inicio de sesión) y en el panel del superadmin.
import { cx } from './ui.jsx';

export const PLATFORM_NAME = 'Comanda Systems';

/** Nombre de la plataforma en una línea. */
export function PlatformWordmark({ className = '' }) {
  return (
    <span className={cx('font-black tracking-tight whitespace-nowrap', className)}>
      Comanda <span className="text-amber-400">Systems</span>
    </span>
  );
}

/** Portada de la pantalla de inicio de sesión. */
export default function PlatformHero({ className = '' }) {
  return (
    <div className={cx('relative overflow-hidden bg-slate-900 flex items-center justify-center p-8', className)}>
      <div className="absolute inset-0" style={{ background: 'radial-gradient(circle at 30% 20%, rgba(251,191,36,.18), transparent 55%)' }} />
      <div className="absolute inset-0" style={{ background: 'radial-gradient(circle at 80% 90%, rgba(251,191,36,.10), transparent 50%)' }} />
      <div className="relative text-center md:text-left max-w-md">
        <h2 className="font-black tracking-tight leading-none text-5xl md:text-7xl">
          Comanda
          <span className="block text-amber-400">Systems</span>
        </h2>
        <p className="mt-4 md:mt-6 text-lg md:text-xl text-slate-300 font-semibold">Punto de venta para negocios de comida</p>
        <p className="mt-2 text-sm md:text-base text-slate-500">Pedidos · Cocina · Caja · Insumos · Corte de turno</p>
      </div>
    </div>
  );
}
