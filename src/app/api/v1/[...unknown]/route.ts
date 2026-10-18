import { notFound } from "@/api/problem";

function handler(request: Request) {
  const { pathname } = new URL(request.url);
  return notFound(pathname, `Aucune Route ne correspond à ${pathname}.`);
}

export {
  handler as DELETE,
  handler as GET,
  handler as PATCH,
  handler as POST,
  handler as PUT,
};
