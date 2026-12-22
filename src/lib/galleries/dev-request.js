// The /curate endpoints write source files, and `next dev` listens on the LAN.

const LOOPBACK_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * Why a write request must be refused, or null if it may proceed.
 *
 * Without this, any page open in the developer's browser could POST here: a
 * text/plain cross-site request needs no preflight, and request.json() parses
 * it all the same. Matching Origin to Host is not enough on its own, because a
 * LAN client or a DNS-rebinding page can make both agree, so the host must also
 * be this machine. Curating from another device is therefore refused.
 */
export function rejectForeignWrite({ headers }) {
  if (!headers.get('content-type')?.startsWith('application/json')) {
    return 'Content-Type must be application/json';
  }
  const host = headers.get('host');
  if (!URL.canParse(`http://${host}`) || !LOOPBACK_HOSTNAMES.has(new URL(`http://${host}`).hostname)) {
    return 'Writes are only accepted on localhost';
  }
  const origin = headers.get('origin');
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) {
    return 'Cross-origin writes are refused';
  }
  return null;
}
