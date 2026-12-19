import { createHmac, timingSafeEqual } from 'node:crypto';

const AUTH_SECRET = process.env.APP_AUTH_SECRET || 'shidai-zhousan-class-journal-auth-secret';
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 14;

export interface AppTokenPayload {
  sub: string;
  iat: number;
  exp: number;
}

function encodeSegment(value: string): string {
  return Buffer.from(value, 'utf8').toString('base64url');
}

function sign(input: string): string {
  return createHmac('sha256', AUTH_SECRET).update(input).digest('base64url');
}

export function signAppToken(userId: string): string {
  const now = Math.floor(Date.now() / 1000);
  const header = encodeSegment(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = encodeSegment(
    JSON.stringify({ sub: userId, iat: now, exp: now + TOKEN_TTL_SECONDS }),
  );
  return `${header}.${payload}.${sign(`${header}.${payload}`)}`;
}

export function verifyAppToken(token: string): AppTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, signature] = parts;
  const expected = sign(`${header}.${payload}`);
  const signatureBuffer = Buffer.from(signature, 'utf8');
  const expectedBuffer = Buffer.from(expected, 'utf8');
  if (signatureBuffer.length !== expectedBuffer.length) return null;
  if (!timingSafeEqual(signatureBuffer, expectedBuffer)) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8'),
    ) as Partial<AppTokenPayload>;
    if (typeof parsed.sub !== 'string' || !parsed.sub) return null;
    if (typeof parsed.exp !== 'number' || parsed.exp * 1000 <= Date.now()) {
      return null;
    }
    return { sub: parsed.sub, iat: Number(parsed.iat) || 0, exp: parsed.exp };
  } catch {
    return null;
  }
}
