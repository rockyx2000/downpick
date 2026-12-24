import { type NextRequest, NextResponse } from "next/server";

/**
 * ログインの有無を、Cookie があるかどうかだけで大まかに振り分ける。
 * 本当の確認は各画面とAPIが行う。ここは、外枠だけが一瞬見えるのを防ぐためのもの。(ADR 0012)
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const signedIn = request.cookies.has("downpick.session_token");
  const isEntrance = pathname === "/login" || pathname === "/signup";
  if (!signedIn && !isEntrance) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next|.*\\.[a-z0-9]+$).*)"],
};
