// Il token beta non lo verifichiamo più noi: lo tiene l'addon Discord (ruolo beta = unica fonte
// di verità), qui sul sito giriamo solo il file del motore dopo che ha detto di sì.
const ADDON_API = process.env.ROOMCAST_ADDON_API || 'http://127.0.0.1:3065/v1';
const SERVICE_KEY = process.env.ROOMCAST_SERVICE_KEY || '';

export async function validateBetaToken(token) {
  if (!SERVICE_KEY || typeof token !== 'string' || !token) return false;
  try {
    const res = await fetch(`${ADDON_API}/beta/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${SERVICE_KEY}` },
      body: JSON.stringify({ token }),
      signal: AbortSignal.timeout(10000),
    });
    const body = await res.json();
    return Boolean(body.ok && body.data?.valid);
  } catch {
    return false;
  }
}
