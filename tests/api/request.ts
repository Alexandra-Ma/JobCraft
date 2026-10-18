/** Construit une vraie requête HTTP vers l'API, comme le ferait un client. */
export function apiRequest(path: string, headers: HeadersInit = {}): Request {
  return new Request(`http://localhost/api/v1${path}`, { headers });
}
