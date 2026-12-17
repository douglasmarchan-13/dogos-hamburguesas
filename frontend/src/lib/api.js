// Cliente HTTP de la API del POS.

const TOKEN_KEY = 'pos-dogos-token';

/**
 * URL de la API. Si no se define VITE_API_URL se usa el mismo host desde el que se abrió la app
 * en el puerto 3100: así funciona igual en la computadora (localhost) y en el celular (IP de la red).
 */
export const API_URL = (import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:3100/api`).replace(/\/$/, '');

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => (token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY));

let onUnauthorized = () => {};
/** Se llama cuando el token expira o es inválido (para regresar al login). */
export const setUnauthorizedHandler = (fn) => (onUnauthorized = fn);

async function request(method, path, body) {
  let res;
  try {
    res = await fetch(API_URL + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('No hay conexión con el servidor. Revisa que la API esté encendida.', 0);
  }

  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (res.ok) return data;

  if (res.status === 401 && path !== '/auth/login') onUnauthorized();
  const message = Array.isArray(data?.message) ? data.message.join('. ') : data?.message || `Error ${res.status}`;
  throw new ApiError(message, res.status);
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body = {}) => request('POST', path, body),
  patch: (path, body) => request('PATCH', path, body),
  del: (path) => request('DELETE', path),
};
