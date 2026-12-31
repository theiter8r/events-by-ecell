import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
export async function proxy(req: NextRequest) {
  let response = NextResponse.next({ request: req });
  if (
    !process.env.DATABASE_URL ||
    !req.cookies.getAll().some((c) => /^sb-.+-auth-token(\.\d+)?$/.test(c.name))
  )
    return response;
  const client = createServerClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_ANON_KEY!,
    {
      cookieOptions: {
        httpOnly: true,
        secure: true,
        sameSite: "lax",
        path: "/",
      },
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll(items) {
          for (const { name, value } of items) req.cookies.set(name, value);
          response = NextResponse.next({ request: req });
          for (const { name, value, options } of items)
            response.cookies.set(name, value, options);
          response.headers.set("Cache-Control", "private, no-store");
        },
      },
    },
  );
  // Only refresh cookies here. Server-side identity checks verify the user.
  await client.auth.getSession();
  return response;
}
export const config = {
  matcher: [
    "/",
    "/events/:path*",
    "/clubs/:path*",
    "/tickets",
    "/admin/:path*",
    "/manage",
    "/singularity-hack/:path*",
    "/login",
    "/api/sheets",
  ],
};
