import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { DEFAULT_SETTINGS } from './catalog.js';
import { buildLine } from './mods.js';
import { api, getToken, setToken, setUnauthorizedHandler } from './api.js';
import {
  fromCartLine, fromPayment, fromProductForm, fromSettings, toCategory, toExpense, toIngredient, toExtra, toOrder, toProduct, toReport, toSettings,
  toShift, toSupply,
} from './adapters.js';
import { createDemoSales } from './mock.js';

// -----------------------------------------------------------------------------
// Carrito: vive en el dispositivo para que tomar pedidos sea instantáneo.
// Todo lo demás (órdenes, turnos, inventario, caja) vive en el servidor.
// -----------------------------------------------------------------------------
// v2: la personalización usa "ingredients" (antes veggies/sauces); un carrito viejo se descarta.
const CART_KEY = 'pos-dogos-carrito-v2';
const USER_KEY = 'pos-dogos-usuario';
const REFRESH_MS = 5000;

const emptyCart = { cart: [], cartMeta: { customer: '', mode: 'aqui' } };

function loadCart() {
  try {
    return { ...emptyCart, ...JSON.parse(localStorage.getItem(CART_KEY)) };
  } catch {
    return emptyCart;
  }
}

function cartReducer(state, action) {
  switch (action.type) {
    case 'CART_ADD': {
      const line = buildLine(action.product, action.mods, action.qty ?? 1, action.extras, action.products);
      const exists = state.cart.some((l) => l.key === line.key);
      return {
        ...state,
        cart: exists ? state.cart.map((l) => (l.key === line.key ? { ...l, qty: l.qty + line.qty } : l)) : [...state.cart, line],
      };
    }
    case 'CART_QTY':
      return { ...state, cart: state.cart.map((l) => (l.key === action.key ? { ...l, qty: l.qty + action.delta } : l)).filter((l) => l.qty > 0) };
    case 'CART_REMOVE':
      return { ...state, cart: state.cart.filter((l) => l.key !== action.key) };
    case 'CART_CLEAR':
      return { ...state, cart: [], cartMeta: { ...state.cartMeta, customer: '' } };
    case 'CART_META':
      return { ...state, cartMeta: { ...state.cartMeta, ...action.meta } };
    default:
      return state;
  }
}

// -----------------------------------------------------------------------------
// Datos del servidor
// -----------------------------------------------------------------------------
const emptyServer = {
  loaded: false,
  categories: [],
  ingredients: [],
  products: [],
  extras: [],
  inventory: [],
  settings: DEFAULT_SETTINGS,
  shift: null,
  orders: [],
  expenses: [],
  report: null,
  connectionError: null,
};

const canManageCash = (user) => user && user.role !== 'cocina';

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [user, setUser] = useState(() => (getToken() ? JSON.parse(localStorage.getItem(USER_KEY) || 'null') : null));
  const [cartState, dispatchCart] = useReducer(cartReducer, undefined, loadCart);
  const [server, setServer] = useState(emptyServer);
  const serverRef = useRef(server);
  serverRef.current = server;
  const refreshing = useRef(false);

  useEffect(() => localStorage.setItem(CART_KEY, JSON.stringify(cartState)), [cartState]);

  // ---------- Sesión ----------
  const logout = useCallback(() => {
    setToken(null);
    localStorage.removeItem(USER_KEY);
    setUser(null);
    setServer(emptyServer);
  }, []);

  // Con llaves: si el efecto regresara la función, React la tomaría como limpieza y cerraría la sesión al recargar.
  useEffect(() => {
    setUnauthorizedHandler(logout);
  }, [logout]);

  const login = useCallback(async (email, password) => {
    const { accessToken, user: profile } = await api.post('/auth/login', { email, password });
    setToken(accessToken);
    localStorage.setItem(USER_KEY, JSON.stringify(profile));
    setUser(profile);
    return profile;
  }, []);

  // ---------- Carga y refresco ----------
  const loadCatalog = useCallback(async () => {
    const [menu, settings] = await Promise.all([api.get('/menu'), api.get('/settings')]);
    const products = user?.role === 'gerente' ? await api.get('/products?includeInactive=true') : menu.products;
    setServer((s) => ({
      ...s,
      categories: menu.categories.map(toCategory),
      ingredients: (menu.ingredients ?? []).map(toIngredient),
      products: products.map(toProduct),
      extras: menu.extras.map(toExtra),
      settings: toSettings(settings),
    }));
  }, [user?.role]);

  const refresh = useCallback(async () => {
    if (refreshing.current || !getToken()) return;
    refreshing.current = true;
    try {
      const [{ shift }, supplies] = await Promise.all([api.get('/shifts/current'), api.get('/supplies')]);
      const next = { shift: toShift(shift), inventory: supplies.map(toSupply), orders: [], expenses: [], report: null };
      if (shift) {
        const cash = canManageCash(user);
        const [orders, expenses, report] = await Promise.all([
          api.get('/orders'),
          cash ? api.get('/expenses') : Promise.resolve([]),
          cash ? api.get('/reports/shifts/current') : Promise.resolve(null),
        ]);
        Object.assign(next, { orders: orders.map(toOrder), expenses: expenses.map(toExpense), report: toReport(report) });
      }
      setServer((s) => ({ ...s, ...next, loaded: true, connectionError: null }));
    } catch (error) {
      if (error.status !== 401) setServer((s) => ({ ...s, loaded: true, connectionError: error.message }));
    } finally {
      refreshing.current = false;
    }
  }, [user]);

  useEffect(() => {
    // El superadmin no pertenece a una empresa: no hay menú, turno ni inventario que cargar.
    if (!user || user.role === 'superadmin') return undefined;
    loadCatalog().catch((e) => setServer((s) => ({ ...s, connectionError: e.message })));
    refresh();
    const id = setInterval(() => !document.hidden && refresh(), REFRESH_MS);
    const onVisible = () => !document.hidden && refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [user, loadCatalog, refresh]);

  /** Ejecuta una acción en el servidor y vuelve a leer el estado. */
  const mutate = useCallback(
    async (fn) => {
      const result = await fn();
      await refresh();
      return result;
    },
    [refresh],
  );

  // ---------- Acciones ----------
  const actions = useMemo(
    () => ({
      login,
      logout,
      refresh,

      // Órdenes
      placeOrder: (payment) =>
        mutate(async () => {
          const { cart, cartMeta } = cartState;
          const order = await api.post('/orders', {
            customer: cartMeta.customer.trim() || undefined,
            mode: cartMeta.mode,
            items: cart.map(fromCartLine),
            payment: payment ? fromPayment(payment) : undefined,
          });
          dispatchCart({ type: 'CART_CLEAR' });
          return { ...toOrder(order), change: order.change };
        }),
      payOrder: (id, payment) =>
        mutate(async () => {
          const order = await api.post(`/orders/${id}/pay`, fromPayment(payment));
          return { ...toOrder(order), change: order.change };
        }),
      setOrderStatus: (id, status) => mutate(() => api.patch(`/orders/${id}/status`, { status })),
      cancelOrder: (id, reason) => mutate(() => api.post(`/orders/${id}/cancel`, { reason })),

      // Caja
      addExpense: (concept, amount) => mutate(() => api.post('/expenses', { concept, amount })),
      removeExpense: (id) => mutate(() => api.del(`/expenses/${id}`)),

      // Insumos
      adjustSupply: (id, delta) => mutate(() => api.post(`/supplies/${id}/adjust`, { delta })),
      updateSupply: (id, patch) => mutate(() => api.patch(`/supplies/${id}`, patch)),
      restock: (values) =>
        mutate(() =>
          api.post('/supplies/restock', { counts: Object.entries(values).map(([supplyId, stock]) => ({ supplyId, stock: Math.max(0, Number(stock) || 0) })) }),
        ),

      // Turno
      openShift: (openingCash, values) =>
        mutate(() =>
          api.post('/shifts/open', {
            openingCash,
            supplyCounts: Object.entries(values).map(([supplyId, stock]) => ({ supplyId, stock: Math.max(0, Number(stock) || 0) })),
          }),
        ),
      getWhatsAppSummary: (countedCash) =>
        api.get(`/reports/shifts/current/whatsapp${countedCash != null ? `?countedCash=${countedCash}` : ''}`),
      closeShift: (countedCash) => mutate(() => api.post('/shifts/current/close', countedCash != null ? { countedCash } : {})),

      // Menú
      saveProduct: async (product, isNew) => {
        const body = fromProductForm(product);
        const saved = isNew
          ? await api.post('/products', { ...body, code: productCode(product.name) })
          : await api.patch(`/products/${product.id}`, body);
        await loadCatalog();
        return saved;
      },
      setProductActive: async (id, active) => {
        await api.patch(`/products/${id}`, { active });
        await loadCatalog();
      },
      deleteProduct: async (id) => {
        await api.del(`/products/${id}`);
        await loadCatalog();
      },
      saveCategory: async (category) => {
        const body = {
          name: category.label,
          emoji: category.emoji,
          supplies: Object.entries(category.supplies || {}).map(([supplyId, quantity]) => ({ supplyId, quantity })),
        };
        const saved = category.id
          ? await api.patch(`/categories/${encodeURIComponent(category.id)}`, body)
          : await api.post('/categories', body);
        await loadCatalog();
        return toCategory(saved);
      },
      saveIngredient: async (ingredient) => {
        const body = { name: ingredient.label };
        const saved = ingredient.id ? await api.patch(`/ingredients/${ingredient.id}`, body) : await api.post('/ingredients', body);
        await loadCatalog();
        return toIngredient(saved);
      },
      deleteIngredient: async (id) => {
        await api.del(`/ingredients/${id}`);
        await loadCatalog();
      },
      deleteCategory: async (id) => {
        await api.del(`/categories/${encodeURIComponent(id)}`);
        await loadCatalog();
      },

      // Ajustes
      saveSettings: async (settings) => {
        const saved = await api.patch('/settings', fromSettings(settings));
        setServer((s) => ({ ...s, settings: toSettings(saved) }));
      },

      // Datos de prueba: crea ventas reales a través de la API
      loadDemoSales: (count) =>
        mutate(async () => {
          if (!serverRef.current.shift) await api.post('/shifts/open', { openingCash: 500 });
          return createDemoSales(serverRef.current.products, count);
        }),
    }),
    [login, logout, refresh, mutate, cartState, loadCatalog],
  );

  // El reducer del carrito necesita los agregados con costo para calcular la vista previa.
  const dispatch = useCallback((action) => dispatchCart(action.type === 'CART_ADD' ? { ...action, extras: serverRef.current.extras, products: serverRef.current.products } : action), []);

  const state = useMemo(() => ({ ...server, ...cartState, user }), [server, cartState, user]);

  return <StoreContext.Provider value={{ state, dispatch, actions }}>{children}</StoreContext.Provider>;
}

/** Código único y legible para un producto nuevo. Ej. "Dogo Ranchero" -> "dogo-ranchero-4f2a" */
function productCode(name) {
  const slug = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 50);
  return `${slug || 'producto'}-${Math.random().toString(36).slice(2, 6)}`;
}

export const useStore = () => useContext(StoreContext);
