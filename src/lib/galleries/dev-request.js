// The /curate endpoints write source files, and `next dev` listens on the LAN.

/**
 * Why a write request must be refused, or null if it may proceed.
 *
 * Without this, any page open in the developer's browser could POST here: a
 * text/plain cross-site request needs no preflight, and request.json() parses
 * it all the same.
 */
export function rejectForeignWrite({ headers }) {
  if (!headers.get('content-type')?.startsWith('application/json')) {
    return 'Content-Type must be application/json';
  }
  const origin = headers.get('origin');
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== headers.get('host')) {
    return 'Cross-origin writes are refused';
  }
  return null;
}
