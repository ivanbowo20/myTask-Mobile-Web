import { NextResponse } from "next/server";

export function middleware(request) {
  const { pathname } = request.nextUrl;

  // Baca token sesi Better Auth dari cookies
  const sessionToken =
    request.cookies.get("better-auth.session_token")?.value ||
    request.cookies.get("__Secure-better-auth.session_token")?.value;

  const isAuthPage = pathname.startsWith("/login") || pathname.startsWith("/register");
  const isDashboardPage =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/tugas") ||
    pathname.startsWith("/kategori") ||
    pathname.startsWith("/notebook") ||
    pathname.startsWith("/notifikasi") ||
    pathname.startsWith("/pengaturan");

  // Jika buka root ("/")
  if (pathname === "/") {
    if (sessionToken) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Jika mencoba akses dashboard/tugas/dll tanpa sesi aktif -> lempar ke login dengan callbackUrl
  if (isDashboardPage && !sessionToken) {
    const loginUrl = new URL("/login", request.url);
    const fullTarget = `${pathname}${request.nextUrl.search || ""}`;
    if (fullTarget.startsWith("/") && !fullTarget.startsWith("//")) {
      loginUrl.searchParams.set("callbackUrl", fullTarget);
    }
    return NextResponse.redirect(loginUrl);
  }

  // Catatan: Pengecekan sesi untuk halaman auth (/login, /register) dipindahkan ke AuthLayout
  // menggunakan auth.api.getSession() yang memvalidasi database sesungguhnya, bukan sekadar
  // mengecek adanya string cookie, guna mencegah infinite redirect loop jika cookie basi/expired.

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/dashboard/:path*",
    "/tugas/:path*",
    "/kategori/:path*",
    "/notebook/:path*",
    "/notifikasi/:path*",
    "/pengaturan/:path*",
    "/login",
    "/register",
  ],
};

