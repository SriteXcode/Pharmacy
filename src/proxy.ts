import { NextResponse, type NextRequest } from "next/server";

function normalizeHost(hostHeader: string): string {
  return hostHeader.toLowerCase().trim();
}

function stripPort(host: string): string {
  return host.split(":")[0];
}

export function proxy(request: NextRequest) {
  const hostHeader = request.headers.get("host");
  if (!hostHeader) return NextResponse.next();

  const host = normalizeHost(hostHeader);
  const hostNoPort = stripPort(host);
  const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000")
    .toLowerCase()
    .trim();
  const rootNoPort = stripPort(rootDomain);

  // Allow root platform domain, www.<root>, 127.0.0.1, and any *.vercel.app deployment domain directly
  const isRootPlatform =
    host === rootDomain ||
    hostNoPort === rootNoPort ||
    hostNoPort === `www.${rootNoPort}` ||
    hostNoPort === "127.0.0.1" ||
    hostNoPort.endsWith(".vercel.app");

  if (isRootPlatform) {
    return NextResponse.next();
  }

  const { pathname, search } = request.nextUrl;

  // Avoid rewriting Next.js internals (HMR/assets), API routes, shared legal pages, or /site
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/site") ||
    pathname === "/privacy-policy" ||
    pathname === "/refund-policy"
  ) {
    return NextResponse.next();
  }

  // Subdomain of root domain (e.g. sharma.localhost:3000 or sharma.yourdomain.in)
  if (hostNoPort.endsWith(`.${rootNoPort}`)) {
    const subdomain = hostNoPort.slice(0, -(rootNoPort.length + 1));
    if (subdomain && subdomain !== "www") {
      const targetPath = `/site/sub/${encodeURIComponent(subdomain)}${pathname === "/" ? "" : pathname}`;
      const url = new URL(`${targetPath}${search}`, request.url);
      return NextResponse.rewrite(url);
    }
  }

  // Custom domain (e.g. sharmamedical.in or www.sharmamedical.in)
  const bareCustomDomain = hostNoPort.replace(/^www\./, "");
  const targetPath = `/site/domain/${encodeURIComponent(bareCustomDomain)}${pathname === "/" ? "" : pathname}`;
  const url = new URL(`${targetPath}${search}`, request.url);
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: [
    "/((?!api|_next|favicon.ico|sw.js|manifest.json|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)",
  ],
};
