import { type NextRequest, NextResponse } from "next/server";
import {
  isValidSessionToken,
  loginPath,
  sessionCookie,
} from "@/admin/session-token";

/**
 * Renvoie vers la connexion toute page du Backoffice demandée sans session valide.
 * Premier filtre seulement : chaque page et chaque Server Action revérifie la session.
 */
export function proxy(request: NextRequest) {
  const token = request.cookies.get(sessionCookie)?.value;
  if (isValidSessionToken(token, Date.now(), process.env.SESSION_SECRET)) {
    return NextResponse.next();
  }
  return NextResponse.redirect(new URL(loginPath, request.url));
}

export const config = {
  matcher: ["/admin", "/admin/((?!connexion).*)"],
};
