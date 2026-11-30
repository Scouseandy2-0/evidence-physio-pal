// Local preview helper: keep the browser-visible host so same-origin API checks
// behave the same whether the developer opens localhost or 127.0.0.1.
export function localRequestURL(request, port = 4173) {
  const host = request.headers?.host || `127.0.0.1:${port}`;
  return new URL(request.url, `http://${host}`);
}
