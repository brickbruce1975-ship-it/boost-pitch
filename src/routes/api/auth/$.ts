import { createFileRoute } from "@tanstack/react-router";
import { auth, LEGACY_OAUTH_CALLBACK_PREFIX } from "@/lib/auth/server";

const LEGACY_CALLBACK = `/api/auth${LEGACY_OAUTH_CALLBACK_PREFIX}`;

/**
 * The broker returns to the pre-1.7 `/api/auth/oauth2/callback/<id>` path
 * (see `withLegacyCallbackPath` in server.ts). Better Auth 1.7 only routes
 * `/api/auth/callback/<id>`, so rewrite internally — same origin, method,
 * headers, body and query — before handing the request over.
 */
function handle(request: Request): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname.startsWith(LEGACY_CALLBACK)) {
    url.pathname = `/api/auth/callback/${url.pathname.slice(LEGACY_CALLBACK.length)}`;
    return auth.handler(new Request(url, request));
  }
  return auth.handler(request);
}

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: ({ request }) => handle(request),
      POST: ({ request }) => handle(request),
    },
  },
});
