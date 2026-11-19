import dns from 'dns/promises';

function isPrivateIp(ip: string): boolean {
  // IPv4 checks
  if (ip === '127.0.0.1' || ip.startsWith('127.')) return true;
  if (ip.startsWith('10.')) return true;
  if (ip.startsWith('192.168.')) return true;
  if (ip.startsWith('169.254.')) return true; // Link-local
  if (/^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(ip)) return true; // 172.16.0.0 – 172.31.255.255

  // IPv6 checks
  if (ip === '::1' || ip === '::') return true;
  if (ip.toLowerCase().startsWith('fe80:')) return true; // Link-local
  if (ip.toLowerCase().startsWith('fc00:') || ip.toLowerCase().startsWith('fd00:')) return true; // Unique local

  return false;
}

export async function validateSafeUrl(targetUrl: string): Promise<{ valid: boolean; reason?: string }> {
  let parsed: URL;
  try {
    parsed = new URL(targetUrl);
  } catch {
    return { valid: false, reason: 'Malformed URL format.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, reason: 'Invalid protocol. Only HTTP and HTTPS are permitted.' };
  }

  const hostname = parsed.hostname.toLowerCase();

  const forbiddenHosts = ['localhost', '127.0.0.1', '::1', '0.0.0.0', 'metadata.google.internal'];
  if (forbiddenHosts.includes(hostname)) {
    return { valid: false, reason: 'Access to loopback or internal metadata addresses is strictly forbidden.' };
  }

  // Resolve DNS to verify IP addresses
  try {
    const addresses = await dns.lookup(hostname, { all: true });

    for (const record of addresses) {
      if (isPrivateIp(record.address)) {
        return {
          valid: false,
          reason: `Host ${hostname} resolves to private IP (${record.address}). Crawling is blocked.`,
        };
      }
    }
  } catch (err) {
    return { valid: false, reason: `DNS lookup failed for host ${hostname}: ${(err as Error).message}` };
  }

  return { valid: true };
}
