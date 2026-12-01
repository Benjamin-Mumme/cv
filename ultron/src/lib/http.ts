export function json(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { "cache-control": "private, no-store" },
  });
}

export function deskRedirect(flag: string): Response {
  return new Response(null, {
    status: 303,
    headers: {
      location: `/?google=${flag}`,
      "cache-control": "private, no-store",
    },
  });
}
