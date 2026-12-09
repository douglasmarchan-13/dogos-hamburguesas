import { createContext, useContext, useEffect, useReducer } from 'react';
import { DEFAULT_INVENTORY, DEFAULT_PRODUCTS, DEFAULT_SETTINGS, MENU_VERSION } from './catalog.js';
import { buildLine, cartTotal, sumConsumes } from './mods.js';
import { uid } from './format.js';
import { generateMockData } from './mock.js';

const STORAGE_KEY = 'pos-dogos-burgers-v1';

export function initialState() {
  return {
    products: DEFAULT_PRODUCTS,
    menuVersion: MENU_VERSION,
    inventory: DEFAULT_INVENTORY,
    orders: [],
    expenses: [],
    shift: null, // { id, openedAt, openingCash, seq }
    shiftHistory: [],
    settings: DEFAULT_SETTINGS,
    cart: [],
    cartMeta: { customer: '', mode: 'aqui' },
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      const base = initialState();
      // Si cambió el menú base, reemplazamos los productos guardados por los nuevos
      if (saved.menuVersion !== MENU_VERSION) {
        saved.products = base.products;
        saved.menuVersion = MENU_VERSION;
        saved.cart = [];
      }
      return { ...base, ...saved, settings: { ...base.settings, ...saved.settings }, cartMeta: { ...base.cartMeta, ...saved.cartMeta } };
    }
  } catch (e) {
    console.warn('No se pudo leer el estado guardado', e);
  }
  return initialState();
}

export const applyConsumes = (inventory, consumes, sign) =>
  inventory.map((i) => (consumes[i.id] ? { ...i, qty: i.qty + sign * consumes[i.id] } : i));

function reducer(state, action) {
  switch (action.type) {
    // ---------- Carrito ----------
    case 'CART_ADD': {
      const line = buildLine(action.product, action.mods, action.qty ?? 1);
      const existing = state.cart.find((l) => l.key === line.key);
      const cart = existing
        ? state.cart.map((l) => (l.key === line.key ? { ...l, qty: l.qty + line.qty } : l))
        : [...state.cart, line];
      return { ...state, cart };
    }
    case 'CART_QTY':
      return {
        ...state,
        cart: state.cart.map((l) => (l.key === action.key ? { ...l, qty: l.qty + action.delta } : l)).filter((l) => l.qty > 0),
      };
    case 'CART_REMOVE':
      return { ...state, cart: state.cart.filter((l) => l.key !== action.key) };
    case 'CART_CLEAR':
      return { ...state, cart: [], cartMeta: { ...state.cartMeta, customer: '' } };
    case 'CART_META':
      return { ...state, cartMeta: { ...state.cartMeta, ...action.meta } };

    // ---------- Órdenes ----------
    case 'PLACE_ORDER': {
      if (!state.cart.length || !state.shift) return state;
      const now = Date.now();
      const seq = state.shift.seq + 1;
      const items = state.cart;
      const consumes = sumConsumes(items);
      let order = {
        id: uid(), number: seq, shiftId: state.shift.id, createdAt: now, statusAt: now,
        customer: state.cartMeta.customer.trim(), mode: state.cartMeta.mode,
        items, total: cartTotal(items), consumes, status: 'nuevo', paid: false, payment: null,
      };
      let inventory = state.inventory;
      if (action.payment) {
        order = { ...order, paid: true, payment: action.payment, paidAt: now };
        inventory = applyConsumes(inventory, consumes, -1);
      }
      return {
        ...state, inventory, orders: [...state.orders, order],
        shift: { ...state.shift, seq }, cart: [], cartMeta: { ...state.cartMeta, customer: '' },
      };
    }
    case 'PAY_ORDER': {
      const order = state.orders.find((o) => o.id === action.id);
      if (!order || order.paid) return state;
      return {
        ...state,
        inventory: applyConsumes(state.inventory, order.consumes, -1),
        orders: state.orders.map((o) => (o.id === action.id ? { ...o, paid: true, payment: action.payment, paidAt: Date.now() } : o)),
      };
    }
    case 'ORDER_STATUS': {
      const now = Date.now();
      return {
        ...state,
        orders: state.orders.map((o) =>
          o.id === action.id
            ? { ...o, status: action.status, statusAt: now, ...(action.status === 'entregado' ? { deliveredAt: now } : {}) }
            : o
        ),
      };
    }
    case 'CANCEL_ORDER': {
      const order = state.orders.find((o) => o.id === action.id);
      if (!order || order.status === 'cancelado') return state;
      return {
        ...state,
        // Si ya estaba cobrada, regresamos los insumos al inventario
        inventory: order.paid ? applyConsumes(state.inventory, order.consumes, +1) : state.inventory,
        orders: state.orders.map((o) =>
          o.id === action.id ? { ...o, status: 'cancelado', statusAt: Date.now(), cancelReason: action.reason || '' } : o
        ),
      };
    }

    // ---------- Gastos / caja chica ----------
    case 'ADD_EXPENSE':
      if (!state.shift) return state;
      return {
        ...state,
        expenses: [...state.expenses, { id: uid(), shiftId: state.shift.id, createdAt: Date.now(), concept: action.concept, amount: action.amount }],
      };
    case 'REMOVE_EXPENSE':
      return { ...state, expenses: state.expenses.filter((e) => e.id !== action.id) };

    // ---------- Inventario ----------
    case 'INV_ADJUST':
      return { ...state, inventory: state.inventory.map((i) => (i.id === action.id ? { ...i, qty: i.qty + action.delta } : i)) };
    case 'INV_UPDATE':
      return { ...state, inventory: state.inventory.map((i) => (i.id === action.id ? { ...i, ...action.patch } : i)) };
    case 'INV_SET_ALL':
      return { ...state, inventory: state.inventory.map((i) => (action.values[i.id] != null ? { ...i, qty: action.values[i.id] } : i)) };

    // ---------- Menú ----------
    case 'PRODUCT_SAVE': {
      const exists = state.products.some((p) => p.id === action.product.id);
      return {
        ...state,
        products: exists ? state.products.map((p) => (p.id === action.product.id ? action.product : p)) : [...state.products, action.product],
      };
    }
    case 'PRODUCT_DELETE':
      return { ...state, products: state.products.filter((p) => p.id !== action.id) };
    case 'PRODUCTS_RESET':
      return { ...state, products: DEFAULT_PRODUCTS };

    // ---------- Turno ----------
    case 'OPEN_SHIFT':
      return {
        ...state,
        shift: { id: uid(), openedAt: Date.now(), openingCash: action.openingCash, seq: 0 },
        inventory: action.inventory ? state.inventory.map((i) => ({ ...i, qty: action.inventory[i.id] ?? i.qty })) : state.inventory,
      };
    case 'CLOSE_SHIFT': {
      const shiftId = state.shift?.id;
      return {
        ...state,
        shift: null,
        shiftHistory: [{ id: shiftId, closedAt: Date.now(), ...action.summary }, ...state.shiftHistory].slice(0, 60),
        orders: state.orders.filter((o) => o.shiftId !== shiftId),
        expenses: state.expenses.filter((e) => e.shiftId !== shiftId),
        cart: [],
      };
    }

    // ---------- Ajustes ----------
    case 'SETTINGS':
      return { ...state, settings: { ...state.settings, ...action.patch } };
    case 'LOAD_MOCK':
      return generateMockData(state);
    case 'RESET_ALL':
      return initialState();
    default:
      return state;
  }
}

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, loadState);
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('No se pudo guardar', e);
    }
  }, [state]);
  return <StoreContext.Provider value={{ state, dispatch }}>{children}</StoreContext.Provider>;
}

export const useStore = () => useContext(StoreContext);
