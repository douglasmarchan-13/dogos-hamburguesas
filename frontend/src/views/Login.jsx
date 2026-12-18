import { useState } from 'react';
import { Mail, Lock, Eye, EyeOff, LogIn, Loader2 } from 'lucide-react';
import { Btn } from '../components/ui.jsx';
import PlatformHero, { PLATFORM_NAME } from '../components/PlatformBrand.jsx';
import { useStore } from '../lib/store.jsx';

export default function Login() {
  const { actions } = useStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) return setError('Escribe tu correo y tu contraseña');
    setLoading(true);
    try {
      await actions.login(email.trim(), password);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const field = 'flex items-center gap-3 h-14 rounded-2xl bg-slate-950 border-2 border-slate-700 focus-within:border-amber-400 px-4';

  return (
    <div className="min-h-dvh flex flex-col md:flex-row bg-slate-950">
      <PlatformHero className="shrink-0 h-[44dvh] min-h-64 md:h-auto md:min-h-dvh md:w-1/2 lg:w-[45%] border-b-[6px] md:border-b-0 md:border-r-[6px] border-slate-950" />

      <div className="flex-1 flex items-center justify-center px-6 py-5 md:p-10">
        <form onSubmit={submit} className="w-full max-w-sm space-y-4 animate-pop">
          <div>
            <h1 className="text-3xl font-black">Iniciar sesión</h1>
            <p className="text-slate-400 mt-1">Punto de venta · {PLATFORM_NAME}</p>
          </div>

          <label className="block">
            <span className="text-sm font-bold text-slate-400">Correo</span>
            <div className={field + ' mt-1'}>
              <Mail className="size-5 text-slate-500 shrink-0" />
              <input type="email" autoComplete="username" value={email} onChange={(e) => { setEmail(e.target.value); setError(''); }}
                placeholder="tu@correo.com" className="w-full bg-transparent outline-none text-lg placeholder:text-slate-600" />
            </div>
          </label>

          <label className="block">
            <span className="text-sm font-bold text-slate-400">Contraseña</span>
            <div className={field + ' mt-1'}>
              <Lock className="size-5 text-slate-500 shrink-0" />
              <input type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); setError(''); }}
                placeholder="••••••••" className="w-full bg-transparent outline-none text-lg placeholder:text-slate-600" />
              <button type="button" onClick={() => setShow((s) => !s)} className="text-slate-400 p-1" aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
                {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
              </button>
            </div>
          </label>

          {error && <p className="text-red-400 font-bold">{error}</p>}

          <Btn type="submit" variant="primary" size="xl" className="w-full" disabled={loading}>
            {loading ? <Loader2 className="size-6 animate-spin" /> : <LogIn className="size-6" />} {loading ? "Entrando…" : "Entrar"}
          </Btn>
        </form>
      </div>
    </div>
  );
}
