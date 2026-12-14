/**
 * Log in with Battle.net, through Soulseeker's authorization server (SKILLS.md, auth rule 8):
 * authorization code with PKCE (S256). Soulseeker sends the user to Battle.net and back to
 * `/auth/callback` with a code; the code and the verifier kept here become the user's tokens.
 *
 * The verifier, the state and the page to return to wait in sessionStorage
 * (`farseer:login`): per tab, gone when it closes, and never sent anywhere but the token
 * endpoint.
 */
export const LOGIN_STORAGE_KEY = 'farseer:login';
export const CALLBACK_PATH = '/auth/callback';
const SCOPE = 'openid api:read account';

export interface PendingLogin {
  state: string;
  verifier: string;
  /** The page the user logged in from: path, search and hash */
  returnTo: string;
}

export function base64url(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** 32 random bytes, base64url: 43 characters, as PKCE's verifier wants */
export function randomToken(): string {
  return base64url(crypto.getRandomValues(new Uint8Array(32)));
}

export async function codeChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64url(new Uint8Array(digest));
}

/** Only a path on this site: never a full address another site could slip in */
export function safeReturnTo(path: string | null | undefined): string {
  return path && path.startsWith('/') && !path.startsWith('//') && !path.startsWith('/\\')
    ? path
    : '/';
}

export interface AuthorizeUrlInput {
  apiBaseUrl: string;
  clientId: string;
  redirectUri: string;
  state: string;
  challenge: string;
}

export function authorizeUrl({
  apiBaseUrl,
  clientId,
  redirectUri,
  state,
  challenge,
}: AuthorizeUrlInput): string {
  const url = new URL('/oidc/auth', apiBaseUrl);
  url.search = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: redirectUri,
    scope: SCOPE,
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  }).toString();
  return url.toString();
}

export interface LoginDeps {
  apiBaseUrl: string;
  clientId: string;
  /** This site's origin: `https://rankwarden.gg` */
  origin: string;
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
}

export const redirectUriFor = (origin: string) => `${origin}${CALLBACK_PATH}`;

/** Prepares the login and gives the address to send the browser to */
export async function beginLogin(deps: LoginDeps, returnTo: string): Promise<string> {
  const pending: PendingLogin = {
    state: randomToken(),
    verifier: randomToken(),
    returnTo: safeReturnTo(returnTo),
  };
  deps.storage?.setItem(LOGIN_STORAGE_KEY, JSON.stringify(pending));
  return authorizeUrl({
    apiBaseUrl: deps.apiBaseUrl,
    clientId: deps.clientId,
    redirectUri: redirectUriFor(deps.origin),
    state: pending.state,
    challenge: await codeChallenge(pending.verifier),
  });
}

/** Why a login came back without tokens */
export type LoginFailure =
  /** The user said no at Battle.net (OAuth `access_denied`) */
  | 'cancelled'
  /** No login was started in this tab, or its state doesn't match: an old or forged link */
  | 'expired'
  /** Soulseeker or Battle.net refused, or the code couldn't be swapped */
  | 'failed';

export class LoginError extends Error {
  constructor(
    readonly reason: LoginFailure,
    message?: string,
  ) {
    super(message ?? reason);
    this.name = 'LoginError';
  }
}

export interface CallbackParams {
  code?: string;
  state?: string;
  error?: string;
  error_description?: string;
}

function readPending(storage: LoginDeps['storage']): PendingLogin | null {
  try {
    const raw = storage?.getItem(LOGIN_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as PendingLogin) : null;
  } catch {
    return null;
  }
}

/**
 * Checks the callback against the pending login (once: it is removed either way) and gives
 * what the code exchange needs. Throws `LoginError` otherwise.
 */
export function takePendingLogin(
  storage: LoginDeps['storage'],
  params: CallbackParams,
): PendingLogin & { code: string } {
  const pending = readPending(storage);
  storage?.removeItem(LOGIN_STORAGE_KEY);

  if (params.error) {
    throw new LoginError(
      params.error === 'access_denied' ? 'cancelled' : 'failed',
      params.error_description ?? params.error,
    );
  }
  if (
    !pending ||
    typeof pending.verifier !== 'string' ||
    !params.state ||
    params.state !== pending.state
  ) {
    throw new LoginError('expired');
  }
  if (!params.code) throw new LoginError('failed', 'no code');
  return { ...pending, returnTo: safeReturnTo(pending.returnTo), code: params.code };
}
