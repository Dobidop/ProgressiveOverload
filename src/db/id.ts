/**
 * Local-only unique id. Sufficient for a single-device offline app; the text PK
 * choice (design.md §3) leaves room to swap in true UUIDs if cross-device merge
 * ever needs stronger guarantees.
 */
export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}
