import { NextResponse } from "next/server";

export function middleware(request) {
  const { pathname } = request.nextUrl;
  const authed = request.cookies.get("signsight_auth")?.value === "1";

  const isTeacherAuthPage =
    pathname === "/teacher/login" || pathname === "/teacher/register";
  const isTeacherApp =
    pathname.startsWith("/teacher") && !isTeacherAuthPage;
  const isStudentApp = pathname.startsWith("/student");
  const isDashboard = pathname.startsWith("/dashboard");

  if ((isTeacherApp || isStudentApp || isDashboard) && !authed) {
    const loginUrl = new URL(
      isTeacherApp ? "/teacher/login" : "/login",
      request.url
    );
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/teacher/:path*", "/student/:path*"],
};
