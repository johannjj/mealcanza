export type UfValue = {
  value: number;
  date: string;
  /** Fecha informada por el proveedor, si pudo validarse. */
  sourceDate?: string;
  source: 'mindicador' | 'fallback';
};
