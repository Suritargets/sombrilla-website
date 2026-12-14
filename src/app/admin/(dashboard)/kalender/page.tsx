import Link from "next/link";
import { and, gte, lte, asc, eq, ne } from "drizzle-orm";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { db, bookings, services } from "@/db";
import { StatusBadge } from "@/components/admin/status-badge";
import { formatDateNL } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Kalender – Sombrilla Beheer" };

const WEEKDAYS = ["ma", "di", "wo", "do", "vr", "za", "zo"];
const MAX_PER_CELL = 3;

/** Month as "YYYY-MM"; `offset` moves it forward or back. */
function shiftMonth(month: string, offset: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + offset, 1)).toISOString().slice(0, 7);
}

export default async function KalenderPage({
  searchParams,
}: {
  searchParams: Promise<{ maand?: string }>;
}) {
  const { maand } = await searchParams;
  // Today in Suriname, not in the server's UTC.
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Paramaribo" });
  const month = maand && /^\d{4}-(0[1-9]|1[0-2])$/.test(maand) ? maand : today.slice(0, 7);

  const [year, monthNumber] = month.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  // Empty cells before the 1st, with Monday as the first column.
  const lead = (new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay() + 6) % 7;
  const cells = Array.from({ length: Math.ceil((lead + daysInMonth) / 7) * 7 }, (_, i) => {
    const day = i - lead + 1;
    return day >= 1 && day <= daysInMonth ? `${month}-${String(day).padStart(2, "0")}` : null;
  });
  const title = new Date(Date.UTC(year, monthNumber - 1, 1)).toLocaleDateString("nl-NL", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  const rows = await db
    .select({
      id: bookings.id,
      date: bookings.date,
      startTime: bookings.startTime,
      endTime: bookings.endTime,
      customerName: bookings.customerName,
      status: bookings.status,
      serviceName: services.name,
    })
    .from(bookings)
    .leftJoin(services, eq(services.id, bookings.serviceId))
    .where(
      and(
        gte(bookings.date, `${month}-01`),
        lte(bookings.date, `${month}-${daysInMonth}`),
        ne(bookings.status, "cancelled"),
      ),
    )
    .orderBy(asc(bookings.date), asc(bookings.startTime));

  // Group by date
  const byDate = new Map<string, typeof rows>();
  for (const r of rows) {
    if (!byDate.has(r.date)) byDate.set(r.date, []);
    byDate.get(r.date)!.push(r);
  }

  const navButton = "rounded-lg border bg-white px-3 py-1.5 text-sm font-medium text-navy hover:bg-muted/40";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy">Kalender</h1>
          <p className="text-sm text-muted-foreground">Afspraken per maand.</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/admin/kalender?maand=${shiftMonth(month, -1)}`} className={navButton} aria-label="Vorige maand">
            <ChevronLeft className="h-5 w-4" />
          </Link>
          <p className="w-40 text-center text-sm font-semibold capitalize text-navy">{title}</p>
          <Link href={`/admin/kalender?maand=${shiftMonth(month, 1)}`} className={navButton} aria-label="Volgende maand">
            <ChevronRight className="h-5 w-4" />
          </Link>
          <Link href="/admin/kalender" className={navButton}>
            Vandaag
          </Link>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border bg-white">
        <div className="grid grid-cols-7 border-b bg-muted/40">
          {WEEKDAYS.map((d) => (
            <p key={d} className="px-2 py-2 text-xs font-semibold text-navy">{d}</p>
          ))}
        </div>
        {/* 1px gaps over a coloured background draw the grid lines */}
        <div className="grid grid-cols-7 gap-px bg-border">
          {cells.map((date, i) => {
            const items = date ? (byDate.get(date) ?? []) : [];
            return (
              <div key={date ?? `empty-${i}`} className={"min-h-24 min-w-0 p-1.5 " + (date ? "bg-white" : "bg-muted")}>
                {date && (
                  <p
                    className={
                      "mb-1 flex h-6 w-6 items-center justify-center rounded-full text-xs " +
                      (date === today ? "bg-navy font-bold text-white" : "text-muted-foreground")
                    }
                  >
                    {Number(date.slice(8))}
                  </p>
                )}
                <ul className="space-y-1">
                  {items.slice(0, MAX_PER_CELL).map((b) => (
                    <li key={b.id}>
                      <Link
                        href={`/admin/afspraken/${b.id}`}
                        title={`${b.startTime.slice(0, 5)} ${b.customerName} · ${b.serviceName}`}
                        className="block truncate rounded bg-mint-soft px-1.5 py-0.5 text-xs text-navy hover:underline"
                      >
                        <span className="font-semibold">{b.startTime.slice(0, 5)}</span> {b.customerName}
                      </Link>
                    </li>
                  ))}
                </ul>
                {items.length > MAX_PER_CELL && (
                  <p className="mt-1 text-xs text-muted-foreground">+{items.length - MAX_PER_CELL} meer</p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {byDate.size === 0 ? (
        <p className="rounded-xl border bg-white px-5 py-10 text-center text-sm text-muted-foreground">
          Geen afspraken in deze maand.
        </p>
      ) : (
        <div className="space-y-6">
          {[...byDate.entries()].map(([date, items]) => (
            <div key={date} className="overflow-hidden rounded-xl border bg-white">
              <div className="border-b bg-muted/40 px-5 py-2.5">
                <p className="text-sm font-semibold text-navy">{formatDateNL(date)}</p>
              </div>
              <ul className="divide-y">
                {items.map((b) => (
                  <li key={b.id}>
                    <Link
                      href={`/admin/afspraken/${b.id}`}
                      className="flex items-center gap-4 px-5 py-3 hover:bg-muted/30"
                    >
                      <span className="w-24 shrink-0 text-sm font-medium text-navy">
                        {b.startTime.slice(0, 5)}–{b.endTime.slice(0, 5)}
                      </span>
                      <span className="flex-1 truncate text-sm">
                        <span className="font-medium text-navy">{b.customerName}</span>
                        <span className="text-muted-foreground"> · {b.serviceName}</span>
                      </span>
                      <StatusBadge status={b.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
