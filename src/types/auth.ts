export type AuthTokens = {
  access_token: string;
  token_type: string;
  expires_in: number;
  refresh_token: string;
  scope: string;
  id_token: string;
};

export function isAuthTokens(value: unknown): value is AuthTokens {
  if (typeof value !== 'object' || value === null) return false;
  const token = value as Record<string, unknown>;
  return typeof token.access_token === 'string' && token.access_token.length > 0
    && typeof token.token_type === 'string'
    && typeof token.expires_in === 'number' && Number.isFinite(token.expires_in) && token.expires_in > 0
    && typeof token.refresh_token === 'string'
    && typeof token.scope === 'string'
    && typeof token.id_token === 'string';
}
