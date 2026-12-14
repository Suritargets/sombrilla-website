"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDateEN } from "@/lib/format";

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

/** Month as "YYYY-MM"; `offset` moves it forward or back. */
function shiftMonth(month: string, offset: number): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + offset, 1)).toISOString().slice(0, 7);
}

export function BookingCalendar({
  serviceId,
  value,
  onChange,
}: {
  serviceId: string;
  value: string;
  onChange: (date: string) => void;
}) {
  // Opening hours are in Suriname time, wherever the visitor is.
  const currentMonth = new Date().toLocaleDateString("en-CA", { timeZone: "America/Paramaribo" }).slice(0, 7);
  const [month, setMonth] = useState(value ? value.slice(0, 7) : currentMonth);
  const key = `${serviceId}:${month}`;
  const [result, setResult] = useState<{ key: string; dates: string[] | null }>({ key: "", dates: null });

  useEffect(() => {
    let stale = false;
    fetch(`/api/availability/month?month=${month}&serviceId=${serviceId}`)
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const data = await r.json();
        if (!stale) setResult({ key, dates: data.dates });
      })
      .catch(() => {
        if (!stale) setResult({ key, dates: null });
      });
    return () => {
      stale = true;
    };
  }, [key, month, serviceId]);

  const loading = result.key !== key;
  const free = new Set(loading ? [] : (result.dates ?? []));

  const [year, monthNumber] = month.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  // Empty cells before the 1st, with Monday as the first column.
  const lead = (new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay() + 6) % 7;
  const title = new Date(Date.UTC(year, monthNumber - 1, 1)).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  const navButton = "rounded-lg border p-2 text-navy hover:bg-mint-soft disabled:opacity-30 disabled:hover:bg-transparent";

  return (
    <div className="max-w-sm rounded-xl border p-4">
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setMonth(shiftMonth(month, -1))}
          disabled={month <= currentMonth}
          className={navButton}
          aria-label="Previous month"
        >
          <ChevronLeft className="size-4" />
        </button>
        <p className="text-sm font-semibold text-navy">{title}</p>
        <button
          type="button"
          onClick={() => setMonth(shiftMonth(month, 1))}
          className={navButton}
          aria-label="Next month"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((d) => (
          <p key={d} className="py-1 text-xs font-medium text-muted-foreground">{d}</p>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`empty-${i}`} />
        ))}
        {Array.from({ length: daysInMonth }, (_, i) => {
          const date = `${month}-${String(i + 1).padStart(2, "0")}`;
          const available = free.has(date);
          return (
            <button
              key={date}
              type="button"
              disabled={!available}
              onClick={() => onChange(date)}
              aria-label={formatDateEN(date)}
              aria-pressed={value === date}
              className={cn(
                "aspect-square rounded-lg text-sm transition-colors",
                !available && "text-muted-foreground/40",
                available && value !== date && "bg-mint-soft font-semibold text-navy hover:bg-mint",
                available && value === date && "bg-navy font-semibold text-white"
              )}
            >
              {i + 1}
            </button>
          );
        })}
      </div>

      <p className="mt-3 text-xs text-muted-foreground" role="status">
        {loading
          ? "Loading availability…"
          : result.dates === null
            ? "Could not load availability. Please try again later."
            : free.size === 0
              ? "No free days this month. Try the next month."
              : "Highlighted days have free times."}
      </p>
    </div>
  );
}
