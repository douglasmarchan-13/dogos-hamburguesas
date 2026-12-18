import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Pencil, Loader2, RefreshCw, UserCog, Wallet, ChefHat, Power, Save, KeyRound } from 'lucide-react';
import { api } from '../lib/api.js';
import { useStore } from '../lib/store.jsx';
import { ROLE_LABELS } from '../lib/catalog.js';
import { Btn, Card, Modal, cx, inputCls, useUI } from '../components/ui.jsx';
import { CredentialsModal, Field, PasswordInput, isEmail } from '../components/accounts.jsx';

const ROLES = [
  { id: 'cajero', label: 'Caja', icon: Wallet, desc: 'Vende, cobra, abre y cierra turno, registra gastos e insumos.' },
  { id: 'cocina', label: 'Cocina', icon: ChefHat, desc: 'Solo ve el tablero de cocina y cambia el estado de las órdenes.' },
  { id: 'gerente', label: 'Gerente', icon: UserCog, desc: 'Todo lo anterior, más menú, precios, equipo, contabilidad y ajustes.' },
];
const ROLE_ORDER = { gerente: 0, cajero: 1, cocina: 2 };

function RolePicker({ value, onChange, disabled }) {
  return (
    <div className="grid gap-2">
      {ROLES.map((r) => {
        const Icon = r.icon;
        const on = value === r.id;
        return (
          <button key={r.id} type="button" disabled={disabled} onClick={() => onChange(r.id)}
            className={cx('flex items-start gap-3 rounded-xl border-2 p-3 text-left transition disabled:opacity-50',
              on ? 'border-amber-400 bg-amber-400/10' : 'border-slate-700 hover:border-slate-500')}>
            <Icon className={cx('size-5 shrink-0 mt-0.5', on ? 'text-amber-300' : 'text-slate-400')} />
            <span>
              <span className="block font-black">{r.label}</span>
              <span className="block text-xs text-slate-400">{r.desc}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Alta (user = null) o edición de una persona del equipo. */
function MemberModal({ user, isSelf, onClose, onSaved }) {
  const { toast } = useUI();
  const isNew = !user;
  const [f, setF] = useState({ name: user?.name ?? '', email: user?.email ?? '', role: user?.role ?? 'cajero', password: '' });
  const [saving, setSaving] = useState(false);
  const set = (patch) => setF((x) => ({ ...x, ...patch }));
  const valid = f.name.trim() && isEmail(f.email) && (!isNew || f.password.length >= 8);

  const submit = async () => {
    setSaving(true);
    try {
      const body = { name: f.name.trim(), email: f.email.trim(), role: f.role };
      if (isNew) body.password = f.password;
      if (isSelf) delete body.role;
      const saved = isNew ? await api.post('/users', body) : await api.patch(`/users/${user.id}`, body);
      onSaved(saved, isNew ? { title: `${saved.name} · ${ROLE_LABELS[saved.role]}`, email: saved.email, password: f.password } : null);
    } catch (err) {
      toast(err.message, 'error');
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={isNew ? 'Nueva persona en el equipo' : `Editar a ${user.name}`}
      subtitle={isNew ? 'Entrará con su correo y la contraseña que definas aquí.' : undefined}
      footer={
        <Btn variant="success" size="xl" className="w-full" disabled={!valid || saving} onClick={submit}>
          {saving ? <Loader2 className="size-6 animate-spin" /> : isNew ? <Plus className="size-6" /> : <Save className="size-6" />} {isNew ? 'Dar de alta' : 'Guardar cambios'}
        </Btn>
      }>
      <div className="space-y-4">
        <Field label="Nombre"><input className={inputCls} autoFocus={isNew} value={f.name} placeholder="Nombre y apellido" onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label="Correo (con este inicia sesión)">
          <input className={inputCls} type="email" autoComplete="off" value={f.email} placeholder="persona@correo.com" onChange={(e) => set({ email: e.target.value })} />
        </Field>
        {isNew && (
          <Field label="Contraseña temporal">
            <PasswordInput value={f.password} onChange={(password) => set({ password })} />
          </Field>
        )}
        <div>
          <p className="text-sm font-bold text-slate-400 mb-1">Puesto</p>
          <RolePicker value={f.role} onChange={(role) => set({ role })} disabled={isSelf} />
          {isSelf && <p className="text-xs text-slate-500 mt-1">No puedes cambiar tu propio puesto.</p>}
        </div>
      </div>
    </Modal>
  );
}

/** Nueva contraseña para una persona del equipo. Cierra las sesiones que tenga abiertas. */
function PasswordModal({ user, isSelf, onClose, onSaved }) {
  const { toast } = useUI();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [saving, setSaving] = useState(false);
  const mismatch = confirmation.length > 0 && confirmation !== password;
  const valid = password.length >= 8 && password === confirmation;

  const submit = async () => {
    setSaving(true);
    try {
      await api.patch(`/users/${user.id}`, { password });
      onSaved(password);
    } catch (err) {
      toast(err.message, 'error');
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} size="sm" title={`Cambiar contraseña de ${user.name}`} subtitle={user.email}
      footer={
        <Btn variant="success" size="xl" className="w-full" disabled={!valid || saving} onClick={submit}>
          {saving ? <Loader2 className="size-6 animate-spin" /> : <KeyRound className="size-6" />} Cambiar contraseña
        </Btn>
      }>
      <div className="space-y-4">
        <Field label="Nueva contraseña">
          <PasswordInput value={password} onChange={(v) => { setPassword(v); setConfirmation(''); }} />
        </Field>
        <Field label="Repítela" hint={mismatch ? 'No coincide con la nueva contraseña.' : undefined}>
          <input className={inputCls + ' font-mono'} type="password" autoComplete="new-password" value={confirmation}
            placeholder="Escríbela otra vez" onChange={(e) => setConfirmation(e.target.value)} />
        </Field>
        <p className="text-sm text-slate-400 rounded-xl bg-slate-800/60 p-3">
          {isSelf
            ? 'Se cerrará tu sesión en los demás dispositivos. En este seguirás conectado.'
            : `Si ${user.name} tiene la app abierta en algún dispositivo, se le cerrará la sesión y tendrá que entrar con la nueva contraseña.`}
        </p>
      </div>
    </Modal>
  );
}

export default function Team() {
  const { state, actions } = useStore();
  const { confirm, toast } = useUI();
  const me = state.user;
  const [changingPassword, setChangingPassword] = useState(null);
  const [users, setUsers] = useState(null);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(null); // 'new' | user
  const [credentials, setCredentials] = useState(null);
  const [busy, setBusy] = useState(null);
  const [showInactive, setShowInactive] = useState(false);

  const load = useCallback(async () => {
    try {
      setUsers(await api.get('/users'));
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const sorted = useMemo(
    () => [...(users ?? [])].sort((a, b) => b.active - a.active || ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || a.name.localeCompare(b.name)),
    [users],
  );
  const inactive = sorted.filter((u) => !u.active).length;
  const visible = showInactive ? sorted : sorted.filter((u) => u.active);
  const counts = ROLES.map((r) => ({ ...r, n: sorted.filter((u) => u.active && u.role === r.id).length }));

  const toggle = async (u) => {
    if (u.active) {
      const ok = await confirm({
        title: `¿Dar de baja a ${u.name}?`,
        message: 'Ya no podrá iniciar sesión. Sus ventas y movimientos se conservan, y puedes reactivarlo cuando quieras.',
        danger: true,
        confirmText: 'Dar de baja',
      });
      if (!ok) return;
    }
    setBusy(u.id);
    try {
      await api.patch(`/users/${u.id}`, { active: !u.active });
      toast(u.active ? `${u.name} dado de baja` : `${u.name} reactivado`);
      await load();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="h-full overflow-y-auto scroll-thin p-3 md:p-5 max-w-4xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-black">Equipo</h1>
          <p className="text-sm text-slate-400">Quién puede entrar al punto de venta y qué puede hacer.</p>
        </div>
        <Btn variant="primary" onClick={() => setEditing('new')}><Plus className="size-5" /> Persona</Btn>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {counts.map((r) => {
          const Icon = r.icon;
          return (
            <Card key={r.id} className="p-3">
              <p className="text-xs text-slate-400 font-bold flex items-center gap-1.5"><Icon className="size-4" /> {r.label}</p>
              <p className="text-2xl font-black tabular-nums">{r.n}</p>
            </Card>
          );
        })}
      </div>

      {error ? (
        <Card className="p-6 text-center space-y-3"><p className="text-red-300 font-bold">{error}</p><Btn onClick={load}><RefreshCw className="size-5" /> Reintentar</Btn></Card>
      ) : users === null ? (
        <div className="py-12 grid place-items-center"><Loader2 className="size-8 animate-spin text-amber-400" /></div>
      ) : (
        <Card className="divide-y divide-slate-800 overflow-hidden">
          {visible.map((u) => {
            const self = u.id === me.id;
            return (
              <div key={u.id} className={cx('flex items-center gap-3 px-4 py-3', !u.active && 'opacity-50')}>
                <div className="size-11 shrink-0 rounded-full bg-amber-400/15 text-amber-300 grid place-items-center font-black text-lg">{u.name.charAt(0).toUpperCase()}</div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold truncate">
                    {u.name} {self && <span className="text-xs text-amber-300 font-black">· Tú</span>} {!u.active && <span className="text-xs text-red-300">· de baja</span>}
                  </p>
                  <p className="text-sm text-slate-400 truncate">{u.email}</p>
                </div>
                <span className="hidden sm:inline-block shrink-0 px-2 py-0.5 rounded-full bg-slate-800 text-xs font-bold text-slate-300">{ROLE_LABELS[u.role]}</span>
                <button className="size-10 shrink-0 rounded-lg bg-slate-800 hover:bg-slate-700 grid place-items-center" title="Editar" onClick={() => setEditing(u)}><Pencil className="size-5" /></button>
                {u.active && (
                  <button className="size-10 shrink-0 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 grid place-items-center" title="Cambiar contraseña" onClick={() => setChangingPassword(u)}>
                    <KeyRound className="size-5" />
                  </button>
                )}
                {!self && (
                  <button className={cx('size-10 shrink-0 rounded-lg grid place-items-center', u.active ? 'bg-red-500/15 text-red-300 hover:bg-red-500/25' : 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25')}
                    title={u.active ? 'Dar de baja' : 'Reactivar'} disabled={busy === u.id} onClick={() => toggle(u)}>
                    {busy === u.id ? <Loader2 className="size-5 animate-spin" /> : <Power className="size-5" />}
                  </button>
                )}
              </div>
            );
          })}
        </Card>
      )}
      {inactive > 0 && (
        <button className="text-sm text-slate-400 hover:text-slate-200 font-bold" onClick={() => setShowInactive((v) => !v)}>
          {showInactive ? 'Ocultar' : 'Mostrar'} personas dadas de baja ({inactive})
        </button>
      )}

      {editing && (
        <MemberModal user={editing === 'new' ? null : editing} isSelf={editing !== 'new' && editing.id === me.id} onClose={() => setEditing(null)}
          onSaved={async (saved, creds) => {
            setEditing(null);
            toast(editing === 'new' ? `${saved.name} dado de alta` : 'Cambios guardados');
            if (creds) setCredentials(creds);
            await load();
          }} />
      )}
      {changingPassword && (
        <PasswordModal user={changingPassword} isSelf={changingPassword.id === me.id} onClose={() => setChangingPassword(null)}
          onSaved={async (password) => {
            const u = changingPassword;
            setChangingPassword(null);
            if (u.id === me.id) {
              // El servidor invalida los tokens anteriores: se obtiene uno nuevo para no sacarte de aquí.
              try { await actions.login(u.email, password); } catch { /* si falla, el próximo 401 lleva al login */ }
              toast('Tu contraseña se cambió');
              return;
            }
            toast(`Contraseña de ${u.name} cambiada`);
            setCredentials({ heading: 'Nueva contraseña', title: `${u.name} · ${ROLE_LABELS[u.role]}`, email: u.email, password });
          }} />
      )}
      <CredentialsModal credentials={credentials} onClose={() => setCredentials(null)} heading={credentials?.heading} />
    </div>
  );
}
