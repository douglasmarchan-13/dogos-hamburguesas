import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2, Plus, Search, LogOut, Users, UserCog, Package, Clock, Loader2, RefreshCw, KeyRound, Power, Save, ShieldCheck, Mail, Phone, ImagePlus,
} from 'lucide-react';
import { api } from '../lib/api.js';
import { useStore } from '../lib/store.jsx';
import { Btn, Card, Modal, Segmented, cx, inputCls, useUI } from '../components/ui.jsx';
import { LOGO_PRESETS, TenantAvatar, TenantBanner, isImageLogo, presetOf } from '../components/TenantBrand.jsx';
import { PlatformWordmark } from '../components/PlatformBrand.jsx';
import { CredentialsModal, Field, PasswordInput, generatePassword } from '../components/accounts.jsx';

// -----------------------------------------------------------------------------
// Utilidades
// -----------------------------------------------------------------------------

/** "Dogos Mike's Centro" -> "dogos-mikes-centro" (igual que el backend). */
const slugify = (text) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

const rtf = new Intl.RelativeTimeFormat('es-MX', { numeric: 'auto' });
function ago(date) {
  if (!date) return 'Sin ventas';
  const mins = Math.round((new Date(date) - Date.now()) / 60000);
  if (Math.abs(mins) < 60) return rtf.format(mins, 'minute');
  const hours = Math.round(mins / 60);
  if (Math.abs(hours) < 24) return rtf.format(hours, 'hour');
  return rtf.format(Math.round(hours / 24), 'day');
}

function StatusBadge({ active }) {
  return (
    <span className={cx('shrink-0 px-2 py-0.5 rounded-full text-xs font-black border',
      active ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40' : 'bg-red-500/15 text-red-300 border-red-500/40')}>
      {active ? 'Activa' : 'Inactiva'}
    </span>
  );
}

// -----------------------------------------------------------------------------
// Logo de la empresa
// -----------------------------------------------------------------------------

/** Igual que LOGO_MAX_LENGTH del backend. */
const MAX_LOGO_LENGTH = 400_000;
const MAX_LOGO_SIDE = 512;

const readAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('No se pudo leer la imagen'));
    reader.readAsDataURL(file);
  });

/** Convierte la imagen elegida en un data URL ligero: las fotos se reducen a 512 px como máximo. */
async function prepareLogo(file) {
  if (file.type === 'image/svg+xml') {
    const url = await readAsDataUrl(file);
    if (url.length > MAX_LOGO_LENGTH) throw new Error('El SVG es demasiado pesado (máx. 300 KB)');
    return url;
  }
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('Sube una imagen PNG, JPG, WebP o SVG');

  const src = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('La imagen no se pudo abrir'));
      el.src = src;
    });
    const scale = Math.min(1, MAX_LOGO_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    // PNG conserva la transparencia; si pesa demasiado, WebP comprimido.
    let url = canvas.toDataURL('image/png');
    if (url.length > MAX_LOGO_LENGTH) url = canvas.toDataURL('image/webp', 0.85);
    if (url.length > MAX_LOGO_LENGTH) throw new Error('La imagen es demasiado pesada; prueba con una más sencilla');
    return url;
  } finally {
    URL.revokeObjectURL(src);
  }
}

/** Elige el logo que verá la empresa en el punto de venta, con vista previa. */
function LogoPicker({ value, onChange, name }) {
  const { toast } = useUI();
  const fileRef = useRef(null);
  const mode = presetOf(value) ? value : isImageLogo(value) ? 'image' : 'none';
  const options = [
    { id: 'none', label: 'Sin logo' },
    ...LOGO_PRESETS.map((p) => ({ id: `preset:${p.id}`, label: p.label })),
    { id: 'image', label: 'Imagen' },
  ];

  const pick = (id) => {
    if (id === 'image') return isImageLogo(value) ? undefined : fileRef.current?.click();
    onChange(id === 'none' ? '' : id);
  };

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      onChange(await prepareLogo(file));
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-2">
      <p className="text-sm font-bold text-slate-400">Logo</p>
      <Segmented value={mode} onChange={pick} options={options} />
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden" onChange={onFile} />
      <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-3 space-y-2">
        <p className="text-xs font-bold text-slate-500">Así lo verá la empresa</p>
        <div className="flex items-center gap-3">
          <TenantAvatar logo={value} name={name || 'Empresa'} size={56} />
          <div className="flex-1 min-w-0">
            <TenantBanner logo={value} name={name || 'Empresa'}
              presetClassName="w-full aspect-[640/180] rounded-xl border-2 border-slate-950"
              className="h-14 px-3 rounded-xl bg-slate-900 border border-slate-800 text-lg" />
          </div>
        </div>
        {mode === 'image' && (
          <Btn size="sm" className="w-full" onClick={() => fileRef.current?.click()}><ImagePlus className="size-4" /> Cambiar imagen</Btn>
        )}
        {mode === 'none' && <p className="text-xs text-slate-500">Se mostrarán las iniciales y el nombre de la empresa.</p>}
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Alta de empresa + primer gerente
// -----------------------------------------------------------------------------
const emptyTenant = {
  name: '', slug: '', slugTouched: false, contactPhone: '', contactEmail: '', withSampleMenu: true, logo: '',
  manager: { name: '', email: '', password: '' },
};

function CreateTenantModal({ onClose, onCreated }) {
  const { toast } = useUI();
  const [f, setF] = useState(emptyTenant);
  const [saving, setSaving] = useState(false);
  const set = (patch) => setF((x) => ({ ...x, ...patch }));
  const setManager = (patch) => setF((x) => ({ ...x, manager: { ...x.manager, ...patch } }));
  const slug = f.slugTouched ? f.slug : slugify(f.name);

  const valid = f.name.trim() && slug && f.manager.name.trim() && /\S+@\S+\.\S+/.test(f.manager.email) && f.manager.password.length >= 8;

  const submit = async () => {
    setSaving(true);
    try {
      const { tenant } = await api.post('/tenants', {
        name: f.name.trim(),
        slug,
        contactPhone: f.contactPhone.trim() || undefined,
        contactEmail: f.contactEmail.trim() || undefined,
        withSampleMenu: f.withSampleMenu,
        logo: f.logo,
        manager: { name: f.manager.name.trim(), email: f.manager.email.trim(), password: f.manager.password },
      });
      onCreated(tenant, { title: tenant.name, email: f.manager.email.trim().toLowerCase(), password: f.manager.password });
    } catch (err) {
      toast(err.message, 'error');
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} title="Nueva empresa" subtitle="Se crea con sus ajustes, categorías, insumos y su primer gerente."
      footer={
        <Btn variant="success" size="xl" className="w-full" disabled={!valid || saving} onClick={submit}>
          {saving ? <Loader2 className="size-6 animate-spin" /> : <Plus className="size-6" />} {saving ? 'Creando…' : 'Crear empresa'}
        </Btn>
      }>
      <div className="space-y-5">
        <section className="space-y-3">
          <h3 className="font-black flex items-center gap-2"><Building2 className="size-5 text-amber-400" /> Empresa</h3>
          <Field label="Nombre comercial">
            <input className={inputCls + ' text-lg font-bold'} autoFocus value={f.name} placeholder="Ej. Dogos del Norte" onChange={(e) => set({ name: e.target.value })} />
          </Field>
          <Field label="Identificador" hint="Único en la plataforma. Minúsculas, números y guiones.">
            <input className={inputCls + ' font-mono'} value={slug} placeholder="dogos-del-norte"
              onChange={(e) => set({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''), slugTouched: true })} />
          </Field>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Teléfono de contacto (opcional)">
              <input className={inputCls} inputMode="tel" value={f.contactPhone} placeholder="55 1234 5678" onChange={(e) => set({ contactPhone: e.target.value })} />
            </Field>
            <Field label="Correo de contacto (opcional)">
              <input className={inputCls} type="email" value={f.contactEmail} placeholder="Si se deja vacío, el del gerente" onChange={(e) => set({ contactEmail: e.target.value })} />
            </Field>
          </div>
          <div>
            <p className="text-sm font-bold text-slate-400 mb-1">Menú inicial</p>
            <Segmented value={f.withSampleMenu ? 'sample' : 'empty'} onChange={(v) => set({ withSampleMenu: v === 'sample' })}
              options={[{ id: 'sample', label: 'Menú de ejemplo' }, { id: 'empty', label: 'Vacío' }]} />
            <p className="text-xs text-slate-500 mt-1">
              {f.withSampleMenu ? '33 productos (dogos, hamburguesas, bebidas y combos) con sus recetas. El gerente puede editarlos.' : 'Solo categorías, insumos y agregados. El gerente captura su menú.'}
            </p>
          </div>
          <LogoPicker value={f.logo} name={f.name.trim()} onChange={(logo) => set({ logo })} />
        </section>

        <section className="space-y-3 pt-4 border-t border-slate-800">
          <h3 className="font-black flex items-center gap-2"><UserCog className="size-5 text-amber-400" /> Gerente</h3>
          <p className="text-sm text-slate-400 -mt-2">Podrá dar de alta a sus colaboradores y a otros gerentes.</p>
          <Field label="Nombre">
            <input className={inputCls} value={f.manager.name} placeholder="Nombre y apellido" onChange={(e) => setManager({ name: e.target.value })} />
          </Field>
          <Field label="Correo (con este inicia sesión)">
            <input className={inputCls} type="email" autoComplete="off" value={f.manager.email} placeholder="gerente@empresa.com" onChange={(e) => setManager({ email: e.target.value })} />
          </Field>
          <Field label="Contraseña temporal">
            <PasswordInput value={f.manager.password} onChange={(password) => setManager({ password })} />
          </Field>
        </section>
      </div>
    </Modal>
  );
}

// -----------------------------------------------------------------------------
// Detalle de empresa: datos, estado y gerentes
// -----------------------------------------------------------------------------
function TenantModal({ tenant, onClose, onChanged, onCredentials }) {
  const { confirm, toast } = useUI();
  const [form, setForm] = useState({
    name: tenant.name, contactName: tenant.contactName, contactPhone: tenant.contactPhone, contactEmail: tenant.contactEmail, logo: tenant.logo ?? '',
  });
  const [managers, setManagers] = useState(null);
  const [busy, setBusy] = useState(null);
  const [adding, setAdding] = useState(null);
  const [resetting, setResetting] = useState(null);
  const dirty = ['name', 'contactName', 'contactPhone', 'contactEmail', 'logo'].some((k) => form[k] !== (tenant[k] ?? ''));

  const loadManagers = useCallback(() => api.get(`/tenants/${tenant.id}/managers`).then(setManagers).catch((e) => toast(e.message, 'error')), [tenant.id, toast]);
  useEffect(() => { loadManagers(); }, [loadManagers]);

  const run = async (kind, fn, ok) => {
    setBusy(kind);
    try {
      const result = await fn();
      if (ok) toast(ok);
      return result ?? true;
    } catch (err) {
      toast(err.message, 'error');
      return false;
    } finally {
      setBusy(null);
    }
  };

  const save = () => run('save', async () => {
    await api.patch(`/tenants/${tenant.id}`, {
      name: form.name.trim(), contactName: form.contactName.trim(), contactPhone: form.contactPhone.trim(), contactEmail: form.contactEmail.trim(), logo: form.logo,
    });
    await onChanged();
  }, 'Empresa actualizada');

  const toggleActive = async () => {
    const off = tenant.active;
    const ok = await confirm({
      title: off ? `¿Desactivar ${tenant.name}?` : `¿Reactivar ${tenant.name}?`,
      message: off ? 'Nadie de esta empresa podrá iniciar sesión ni vender. Sus datos se conservan y puedes reactivarla cuando quieras.' : 'Sus usuarios activos podrán volver a entrar.',
      danger: off,
      confirmText: off ? 'Desactivar' : 'Reactivar',
    });
    if (ok) run('active', async () => { await api.patch(`/tenants/${tenant.id}`, { active: !off }); await onChanged(); }, off ? 'Empresa desactivada' : 'Empresa reactivada');
  };

  const addManager = async () => {
    const body = { name: adding.name.trim(), email: adding.email.trim(), password: adding.password };
    const ok = await run('add', () => api.post(`/tenants/${tenant.id}/managers`, body), 'Gerente agregado');
    if (ok) {
      setAdding(null);
      await Promise.all([loadManagers(), onChanged()]);
      onCredentials({ title: tenant.name, email: body.email.toLowerCase(), password: body.password });
    }
  };

  const resetPassword = async () => {
    const ok = await run('reset', () => api.patch(`/tenants/${tenant.id}/managers/${resetting.user.id}`, { password: resetting.password }), 'Contraseña actualizada');
    if (ok) {
      onCredentials({ title: tenant.name, email: resetting.user.email, password: resetting.password });
      setResetting(null);
    }
  };

  const toggleManager = async (m) => {
    if (m.active && managers.filter((x) => x.active).length === 1) {
      const sure = await confirm({ title: 'Es el único gerente activo', message: 'La empresa se quedará sin nadie que pueda administrar usuarios, menú y ajustes. ¿Continuar?', danger: true, confirmText: 'Desactivar' });
      if (!sure) return;
    }
    const ok = await run(`m-${m.id}`, () => api.patch(`/tenants/${tenant.id}/managers/${m.id}`, { active: !m.active }), m.active ? 'Gerente desactivado' : 'Gerente reactivado');
    if (ok) await Promise.all([loadManagers(), onChanged()]);
  };

  const input = (key, props = {}) => <input className={inputCls} value={form[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} {...props} />;

  return (
    <Modal open onClose={onClose} size="lg"
      title={<span className="flex items-center gap-3">{tenant.name} <StatusBadge active={tenant.active} /></span>}
      subtitle={<span className="font-mono">{tenant.slug}</span>}>
      <div className="grid md:grid-cols-2 gap-5">
        <section className="space-y-3">
          <h3 className="font-black">Datos de la empresa</h3>
          <Field label="Nombre comercial">{input('name')}</Field>
          <Field label="Contacto">{input('contactName')}</Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Teléfono">{input('contactPhone', { inputMode: 'tel' })}</Field>
            <Field label="Correo">{input('contactEmail', { type: 'email' })}</Field>
          </div>
          <LogoPicker value={form.logo} name={form.name.trim()} onChange={(logo) => setForm((f) => ({ ...f, logo }))} />
          <Btn variant="success" className="w-full" disabled={!dirty || !form.name.trim() || !!busy} onClick={save}>
            {busy === 'save' ? <Loader2 className="size-5 animate-spin" /> : <Save className="size-5" />} Guardar cambios
          </Btn>
          <div className="pt-3 border-t border-slate-800">
            <Btn variant={tenant.active ? 'outline' : 'primary'} className={cx('w-full', tenant.active && 'text-red-300 border-red-500/50 hover:bg-red-500/10')} disabled={!!busy} onClick={toggleActive}>
              {busy === 'active' ? <Loader2 className="size-5 animate-spin" /> : <Power className="size-5" />} {tenant.active ? 'Desactivar empresa' : 'Reactivar empresa'}
            </Btn>
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-black">Gerentes</h3>
            {!adding && <Btn size="sm" variant="primary" onClick={() => setAdding({ name: '', email: '', password: '' })}><Plus className="size-4" /> Gerente</Btn>}
          </div>

          {adding && (
            <Card className="p-3 space-y-2 border-amber-400/40">
              <input className={inputCls} autoFocus placeholder="Nombre" value={adding.name} onChange={(e) => setAdding((a) => ({ ...a, name: e.target.value }))} />
              <input className={inputCls} type="email" autoComplete="off" placeholder="Correo" value={adding.email} onChange={(e) => setAdding((a) => ({ ...a, email: e.target.value }))} />
              <PasswordInput value={adding.password} onChange={(password) => setAdding((a) => ({ ...a, password }))} />
              <div className="grid grid-cols-2 gap-2">
                <Btn onClick={() => setAdding(null)}>Cancelar</Btn>
                <Btn variant="success" disabled={!adding.name.trim() || !/\S+@\S+\.\S+/.test(adding.email) || adding.password.length < 8 || !!busy} onClick={addManager}>
                  {busy === 'add' ? <Loader2 className="size-5 animate-spin" /> : <Plus className="size-5" />} Agregar
                </Btn>
              </div>
            </Card>
          )}

          {managers === null ? (
            <div className="py-6 grid place-items-center text-slate-500"><Loader2 className="size-6 animate-spin" /></div>
          ) : managers.length === 0 ? (
            <p className="text-slate-400 text-sm">Esta empresa no tiene gerentes.</p>
          ) : (
            <div className="space-y-2">
              {managers.map((m) => (
                <Card key={m.id} className={cx('p-3', !m.active && 'opacity-50')}>
                  <div className="flex items-start gap-3">
                    <div className="size-10 shrink-0 rounded-full bg-amber-400/15 text-amber-300 grid place-items-center font-black">{m.name.charAt(0).toUpperCase()}</div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold truncate">{m.name} {!m.active && <span className="text-xs text-red-300">(inactivo)</span>}</p>
                      <p className="text-sm text-slate-400 truncate">{m.email}</p>
                    </div>
                  </div>
                  {resetting?.user.id === m.id ? (
                    <div className="mt-3 space-y-2">
                      <PasswordInput value={resetting.password} onChange={(password) => setResetting((r) => ({ ...r, password }))} />
                      <div className="grid grid-cols-2 gap-2">
                        <Btn size="sm" onClick={() => setResetting(null)}>Cancelar</Btn>
                        <Btn size="sm" variant="success" disabled={resetting.password.length < 8 || !!busy} onClick={resetPassword}>
                          {busy === 'reset' ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Guardar
                        </Btn>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <Btn size="sm" disabled={!!busy || !m.active} onClick={() => setResetting({ user: m, password: generatePassword() })}><KeyRound className="size-4" /> Contraseña</Btn>
                      <Btn size="sm" disabled={!!busy} onClick={() => toggleManager(m)}>
                        {busy === `m-${m.id}` ? <Loader2 className="size-4 animate-spin" /> : <Power className="size-4" />} {m.active ? 'Desactivar' : 'Reactivar'}
                      </Btn>
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
        </section>
      </div>
    </Modal>
  );
}

// -----------------------------------------------------------------------------
// Pantalla principal
// -----------------------------------------------------------------------------
function TenantCard({ t, onOpen }) {
  return (
    <button onClick={onOpen} className={cx('w-full min-w-0 text-left rounded-2xl bg-slate-900 border border-slate-800 hover:border-amber-400/60 transition p-4 flex flex-col gap-3 active:scale-[.99]', !t.active && 'opacity-60')}>
      <div className="flex items-start gap-3">
        <TenantAvatar logo={t.logo ?? ''} name={t.name} size={48} />
        <div className="flex-1 min-w-0">
          <p className="font-black text-lg leading-tight truncate">{t.name}</p>
          <p className="text-xs text-slate-500 font-mono truncate">{t.slug}</p>
        </div>
        <StatusBadge active={t.active} />
      </div>
      {(t.contactName || t.contactPhone || t.contactEmail) && (
        <div className="text-sm text-slate-400 space-y-0.5 min-w-0">
          {t.contactName && <p className="truncate font-semibold text-slate-300">{t.contactName}</p>}
          {t.contactEmail && <p className="truncate flex items-center gap-1.5"><Mail className="size-3.5 shrink-0" /> {t.contactEmail}</p>}
          {t.contactPhone && <p className="truncate flex items-center gap-1.5"><Phone className="size-3.5 shrink-0" /> {t.contactPhone}</p>}
        </div>
      )}
      <div className="grid grid-cols-3 gap-2 text-center mt-auto">
        <div className="rounded-xl bg-slate-800/60 py-2">
          <p className="font-black tabular-nums">{t.managersCount}</p>
          <p className="text-[11px] text-slate-400 flex items-center justify-center gap-1"><UserCog className="size-3" /> Gerentes</p>
        </div>
        <div className="rounded-xl bg-slate-800/60 py-2">
          <p className="font-black tabular-nums">{t.activeUsersCount}</p>
          <p className="text-[11px] text-slate-400 flex items-center justify-center gap-1"><Users className="size-3" /> Usuarios</p>
        </div>
        <div className="rounded-xl bg-slate-800/60 py-2">
          <p className="font-black tabular-nums">{t.productsCount}</p>
          <p className="text-[11px] text-slate-400 flex items-center justify-center gap-1"><Package className="size-3" /> Productos</p>
        </div>
      </div>
      <p className="text-xs text-slate-500 flex items-center gap-1.5"><Clock className="size-3.5" /> Última venta: {ago(t.lastActivityAt)}</p>
    </button>
  );
}

function Stat({ label, value, sub, icon: Icon }) {
  return (
    <Card className="p-4">
      <p className="text-sm text-slate-400 font-bold flex items-center gap-2"><Icon className="size-4" /> {label}</p>
      <p className="text-3xl font-black tabular-nums mt-1">{value}</p>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
    </Card>
  );
}

export default function SuperAdmin() {
  const { state, actions } = useStore();
  const { toast } = useUI();
  const [tenants, setTenants] = useState(null);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState(null);
  const [credentials, setCredentials] = useState(null);

  const load = useCallback(async () => {
    try {
      setTenants(await api.get('/tenants'));
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const visible = useMemo(() => {
    const q = slugify(query);
    return (tenants ?? []).filter((t) =>
      (filter === 'all' || (filter === 'active') === t.active) &&
      (!q || t.slug.includes(q) || slugify(`${t.contactName} ${t.contactEmail}`).includes(q)));
  }, [tenants, query, filter]);

  const totals = useMemo(() => {
    const list = tenants ?? [];
    return {
      active: list.filter((t) => t.active).length,
      total: list.length,
      users: list.reduce((n, t) => n + (t.active ? t.activeUsersCount : 0), 0),
      managers: list.reduce((n, t) => n + (t.active ? t.managersCount : 0), 0),
      withoutManager: list.filter((t) => t.active && t.managersCount === 0).length,
    };
  }, [tenants]);

  const open = tenants?.find((t) => t.id === openId);

  return (
    <div className="h-dvh flex flex-col">
      <header className="shrink-0 flex items-center justify-between gap-3 px-4 md:px-6 h-16 border-b border-slate-800 bg-slate-950">
        <div className="flex items-center gap-3 min-w-0">
          <PlatformWordmark className="hidden sm:inline text-xl pr-3 mr-1 border-r border-slate-800" />
          <div className="min-w-0">
            <p className="font-black leading-tight truncate flex items-center gap-2"><ShieldCheck className="size-5 text-amber-400 shrink-0" /> Administración de la plataforma</p>
            <p className="text-xs text-slate-400 truncate">{state.user.name} · {state.user.email}</p>
          </div>
        </div>
        <Btn size="sm" onClick={actions.logout}><LogOut className="size-4" /> <span className="hidden sm:inline">Salir</span></Btn>
      </header>

      <main className="flex-1 min-h-0 overflow-y-auto scroll-thin">
        <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Stat icon={Building2} label="Empresas activas" value={totals.active} sub={`${totals.total} en total`} />
            <Stat icon={UserCog} label="Gerentes" value={totals.managers} sub={totals.withoutManager ? `${totals.withoutManager} empresa(s) sin gerente` : 'Todas tienen gerente'} />
            <Stat icon={Users} label="Usuarios activos" value={totals.users} sub="En empresas activas" />
            <Card className="p-4 flex flex-col justify-center">
              <Btn variant="primary" size="lg" className="w-full" onClick={() => setCreating(true)}><Plus className="size-6" /> Nueva empresa</Btn>
            </Card>
          </div>

          <div className="flex flex-col md:flex-row gap-3">
            <div className="flex-1 flex items-center gap-2 h-12 rounded-xl bg-slate-900 border-2 border-slate-800 focus-within:border-amber-400 px-3">
              <Search className="size-5 text-slate-500 shrink-0" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por empresa, contacto o correo"
                className="w-full bg-transparent outline-none placeholder:text-slate-600" />
            </div>
            <Segmented className="md:w-80" value={filter} onChange={setFilter}
              options={[{ id: 'all', label: 'Todas' }, { id: 'active', label: 'Activas' }, { id: 'inactive', label: 'Inactivas' }]} />
          </div>

          {error ? (
            <Card className="p-6 text-center space-y-3">
              <p className="text-red-300 font-bold">{error}</p>
              <Btn onClick={load}><RefreshCw className="size-5" /> Reintentar</Btn>
            </Card>
          ) : tenants === null ? (
            <div className="py-16 grid place-items-center text-slate-500"><Loader2 className="size-10 animate-spin text-amber-400" /></div>
          ) : visible.length === 0 ? (
            <Card className="p-10 text-center text-slate-400">
              <Building2 className="size-12 mx-auto mb-3 opacity-40" />
              {tenants.length === 0 ? (
                <>
                  <p className="text-lg font-black text-slate-200">Aún no hay empresas</p>
                  <p className="mb-4">Da de alta la primera junto con su gerente.</p>
                  <Btn variant="primary" onClick={() => setCreating(true)}><Plus className="size-5" /> Nueva empresa</Btn>
                </>
              ) : <p>Ninguna empresa coincide con la búsqueda.</p>}
            </Card>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {visible.map((t) => <TenantCard key={t.id} t={t} onOpen={() => setOpenId(t.id)} />)}
            </div>
          )}
        </div>
      </main>

      {creating && (
        <CreateTenantModal
          onClose={() => setCreating(false)}
          onCreated={async (tenant, creds) => {
            setCreating(false);
            toast(`${tenant.name} creada`);
            setCredentials(creds);
            await load();
          }}
        />
      )}
      {open && <TenantModal key={open.id} tenant={open} onClose={() => setOpenId(null)} onChanged={load} onCredentials={setCredentials} />}
      <CredentialsModal heading="Acceso del gerente" credentials={credentials} onClose={() => setCredentials(null)} />
    </div>
  );
}
