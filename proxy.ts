import { NextResponse, type NextRequest } from "next/server";

/**
 * Strict Content Security Policy with a fresh nonce per request.
 * Scripts: only our own, the nonce-tagged inline theme script, and what they load ('strict-dynamic').
 * Styles allow 'unsafe-inline' because React renders style attributes (a nonce cannot cover attributes).
 */
/** Only in automated tests: the mock Gemini server's WebSocket origin. */
function testLiveOrigin(): string {
  const base = process.env.GEMINI_BASE_URL?.trim();
  if (!base) return "";
  try {
    const u = new URL(base);
    return ` ${u.protocol === "https:" ? "wss" : "ws"}://${u.host}`;
  } catch {
    return "";
  }
}

export function buildCsp(nonce: string, isDev: boolean): string {
  return [
    "default-src 'self'",
    // 'wasm-unsafe-eval' lets three.js compile its bundled meshopt WebAssembly decoder (3D anatomy); it does not allow JS eval.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    `connect-src 'self' wss://generativelanguage.googleapis.com${testLiveOrigin()}`,
    "media-src 'self' blob:",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    // The hero heart is Sketchfab's embed player.
    "frame-src https://sketchfab.com",
    "frame-ancestors 'none'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

export function proxy(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp(nonce, process.env.NODE_ENV === "development");
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    {
      // Pages only: not API routes, static files, the service worker or icons.
      source: "/((?!api|_next/static|_next/image|favicon.ico|sw.js|icons|manifest.webmanifest|recorder-worklet.js|live-worklet.js).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
