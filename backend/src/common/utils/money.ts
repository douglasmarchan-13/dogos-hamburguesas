/** Redondea a centavos evitando errores de punto flotante. */
export const round2 = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

export const sum = (values: number[]): number => round2(values.reduce((acc, v) => acc + v, 0));
