import { NextRequest, NextResponse } from "next/server";
import { getBookableDates } from "@/lib/availability";

export const dynamic = "force-dynamic";

// GET /api/availability/month?month=YYYY-MM&serviceId=uuid — days with a free slot.
export async function GET(req: NextRequest) {
  const month = req.nextUrl.searchParams.get("month");
  const serviceId = req.nextUrl.searchParams.get("serviceId");

  if (!month || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return NextResponse.json({ error: "Invalid month" }, { status: 400 });
  }
  if (!serviceId) {
    return NextResponse.json({ error: "serviceId ontbreekt" }, { status: 400 });
  }

  // Today in Suriname, not in the server's UTC.
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Paramaribo" });
  const dates = await getBookableDates(month, serviceId, today);
  return NextResponse.json({ month, dates });
}
