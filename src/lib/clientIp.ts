const TRUST_PROXY = process.env.TRUST_PROXY === 'true' || process.env.TRUST_PROXY === '1';

export function getClientIp(request: Request): string {
  if (!TRUST_PROXY) return 'untrusted';

  const cfIp = request.headers.get('cf-connecting-ip');
  if (cfIp?.trim()) return cfIp.trim();

  const realIp = request.headers.get('x-real-ip');
  if (realIp?.trim()) return realIp.trim();

  const forwarded = request.headers.get('x-forwarded-for');
  const first = forwarded?.split(',')[0]?.trim();
  if (first) return first;

  return 'unknown';
}
