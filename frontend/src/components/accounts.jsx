import { useState } from 'react';
import { Check, Copy, Eye, EyeOff, Wand2 } from 'lucide-react';
import { Btn, Modal, inputCls, useUI } from './ui.jsx';

// Piezas compartidas para dar de alta cuentas (superadmin y gerente).

/** Contraseña temporal legible (sin 0/O, 1/l). */
export function generatePassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const values = crypto.getRandomValues(new Uint32Array(10));
  return Array.from(values, (v) => chars[v % chars.length]).join('') + '!';
}

export const isEmail = (v) => /\S+@\S+\.\S+/.test(v);

export const Field = ({ label, hint, children }) => (
  <label className="block">
    <span className="text-sm font-bold text-slate-400">{label}</span>
    <div className="mt-1">{children}</div>
    {hint && <span className="text-xs text-slate-500 mt-1 block">{hint}</span>}
  </label>
);

export function PasswordInput({ value, onChange, placeholder = 'Mínimo 8 caracteres' }) {
  const [show, setShow] = useState(false);
  return (
    <div className="flex gap-2">
      <div className="relative flex-1">
        <input className={inputCls + ' pr-12 font-mono'} type={show ? 'text' : 'password'} value={value} autoComplete="new-password"
          placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
        <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-slate-400"
          aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
          {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
        </button>
      </div>
      <Btn type="button" title="Generar contraseña" onClick={() => { onChange(generatePassword()); setShow(true); }}>
        <Wand2 className="size-5" /> <span className="hidden sm:inline">Generar</span>
      </Btn>
    </div>
  );
}

/** Muestra correo y contraseña recién creados para entregarlos a la persona. */
export function CredentialsModal({ credentials, onClose, heading }) {
  heading ??= 'Datos de acceso';
  const { toast } = useUI();
  const [copied, setCopied] = useState(false);
  if (!credentials) return null;
  const text = `${credentials.title}\nCorreo: ${credentials.email}\nContraseña: ${credentials.password}\nEntra en: ${window.location.origin}`;
  const copy = async () => {
    try {
      // El portapapeles solo existe en https o localhost.
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast('No se pudo copiar: anótalo manualmente', 'error');
    }
  };
  return (
    <Modal open onClose={onClose} size="sm" title={heading} subtitle="Compártelo por un medio seguro. La contraseña no se vuelve a mostrar."
      footer={
        <div className="grid grid-cols-2 gap-3">
          <Btn size="lg" onClick={onClose}>Listo</Btn>
          <Btn size="lg" variant="primary" onClick={copy}>{copied ? <Check className="size-5" /> : <Copy className="size-5" />} {copied ? 'Copiado' : 'Copiar'}</Btn>
        </div>
      }>
      <div className="rounded-2xl bg-slate-950 border border-slate-700 p-4 space-y-2">
        <p className="font-black">{credentials.title}</p>
        <p className="text-sm"><span className="text-slate-400">Correo:</span> <span className="font-mono">{credentials.email}</span></p>
        <p className="text-sm"><span className="text-slate-400">Contraseña:</span> <span className="font-mono text-amber-300">{credentials.password}</span></p>
      </div>
    </Modal>
  );
}
