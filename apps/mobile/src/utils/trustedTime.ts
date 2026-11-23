/**
 * Trusted Time Resolver
 * 
 * Fetches accurate GMT network time directly from Google's lightweight servers.
 * Completely immune to manual Android/iOS system date/time manipulation in settings.
 * 
 * Strict Anti-Exploit Rule:
 * Never fallback to phone local clock or device elapsed ticks.
 * If offline or Google servers cannot be reached, returns null to strictly
 * block any unauthorized credit refills while disconnected.
 */

export async function getTrustedNetworkTime(): Promise<number | null> {
  const endpoints = [
    'https://clients3.google.com/generate_204',
    'https://www.google.com/generate_204',
  ];

  for (const url of endpoints) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);

      // HTTP HEAD transfers 0 body bytes and returns standard RFC 7231 Date header from Google
      const response = await fetch(url, {
        method: 'HEAD',
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      const dateHeader = response.headers.get('date');
      if (dateHeader) {
        const parsedTime = new Date(dateHeader).getTime();
        // Sanity check: must be valid timestamp past Nov 2024
        if (!isNaN(parsedTime) && parsedTime > 1730000000000) {
          return parsedTime;
        }
      }
    } catch {
      // Continue to next Google endpoint
    }
  }

  // STRICT ANTI-EXPLOIT:
  // If offline, in Airplane mode, or Google is unreachable, return null.
  // NEVER trust phone local clock (Date.now()) for credit operations!
  return null;
}
