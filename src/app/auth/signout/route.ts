import { NextResponse } from "next/server";
import { signOut } from "@/auth";

export async function POST(request: Request) {
  await signOut({ redirect: false });
  return NextResponse.redirect(new URL("/login", request.url), 303);
}
