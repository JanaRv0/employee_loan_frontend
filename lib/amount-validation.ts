export function amountEntryError(value: string, maximum: number): string | null {
  if (!Number.isFinite(maximum) || maximum <= 0) return 'No amount can be added.';
  if (!/^\d{0,10}(\.\d{0,2})?$/.test(value)) return 'Use a positive amount with up to two decimal places.';
  if (value && Number(value) > maximum) return `Cannot exceed LKR ${maximum.toLocaleString(undefined, { maximumFractionDigits: 2 })}.`;
  return null;
}
