// proxy.ts
// ----------------------------------------------------------------------------
// Next.js 16 renamed the `middleware` file convention to `proxy`. Behaviour is
// unchanged from the previous middleware.ts: refresh the Supabase session on
// every navigation and keep signed-out visitors out of /dashboard.
//
// Note: /api is intentionally still matched so that route handlers (including
// the anonymous restore endpoint, which must know whether a visitor is signed
// in) always see a freshly refreshed session cookie.
// ----------------------------------------------------------------------------
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Securely read the user (revalidates the token, unlike getSession).
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Protected route logic.
  if (!user && request.nextUrl.pathname.startsWith("/dashboard")) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
