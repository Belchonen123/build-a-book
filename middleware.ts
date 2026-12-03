import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import type { NextFetchEvent, NextRequest } from "next/server";
import { NextResponse } from "next/server";

const isProtected = createRouteMatcher(["/dashboard(.*)"]);

const clerk = clerkMiddleware(async (auth, req) => {
  if (!isProtected(req)) return;
  const { userId } = await auth();
  if (!userId) {
    const url = req.nextUrl.clone();
    url.pathname = "/sign-in";
    url.searchParams.set("redirect_url", req.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
});

export default function middleware(req: NextRequest, event: NextFetchEvent) {
  const handshake = req.nextUrl.searchParams.get("__clerk_handshake");
  if (handshake && (handshake.length > 8192 || handshake.split(".").length !== 3)) {
    const url = req.nextUrl.clone();
    url.searchParams.delete("__clerk_handshake");
    return NextResponse.redirect(url);
  }
  return clerk(req, event);
}

export const config = {
  matcher: ["/((?!_next|.*\\..*).*)", "/(api|trpc)(.*)"],
};
