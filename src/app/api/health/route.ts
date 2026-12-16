import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "gelatopos",
    timestamp: new Date().toISOString(),
  });
}
