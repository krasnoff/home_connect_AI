export async function requestApplianceData(
  haId: string,
  accessToken: string | undefined,
  signal: AbortSignal,
  resource: string,
  label: string,
): Promise<unknown> {
  if (!accessToken) throw new Error('Log in to retrieve appliance data.');
  const baseUrl = process.env.EXPO_PUBLIC_BASE_URL;
  if (!baseUrl) throw new Error('EXPO_PUBLIC_BASE_URL is not configured.');
  if (!haId.trim() || haId === '.' || haId === '..') throw new Error('Invalid appliance ID.');
  const url = `${baseUrl.replace(/\/+$/, '')}/api/homeappliances/${encodeURIComponent(haId)}/${resource}`;
  const response = await fetch(url, {
    method: 'GET',
    headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/vnd.bsh.sdk.v1+json' },
    signal,
  });
  if (!response.ok) throw new Error(`Could not retrieve ${label} (HTTP ${response.status}).`);
  const body: unknown = await response.json();
  signal.throwIfAborted();
  return body && typeof body === 'object' && 'data' in body ? body.data : null;
}
