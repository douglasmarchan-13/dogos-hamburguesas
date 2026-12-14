import { ValueTransformer } from 'typeorm';

/** PostgreSQL regresa NUMERIC como string; lo convertimos a number al leer. */
export const numericTransformer: ValueTransformer = {
  to: (value?: number | null) => value,
  from: (value?: string | null) => (value === null || value === undefined ? value : Number(value)),
};
