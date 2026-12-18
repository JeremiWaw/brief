"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Period, WeekChoice } from "@/lib/types";
import { openRefreshSettled } from "./open-refresh";

type Status = "fetching" | "done" | "failed";

const OPEN_REFRESH_WAIT_MS = 120_000;

export function EditionLoader({ period, week, label, failedLabel }: {
  period: Period;
  week?: WeekChoice;
  label: string;
  failedLabel: string;
}) {
  const router = useRouter();
  const started = useRef(false);
  const [status, setStatus] = useState<Status>("fetching");
  const [refreshing, startRefresh] = useTransition();

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    openRefreshSettled(OPEN_REFRESH_WAIT_MS)
      .then(() =>
        fetch("/api/edition", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(week ? { period, week } : { period }),
        }),
      )
      .then(async (res) => {
        if (res.status === 401) {
          router.push("/login");
          return;
        }
        if (!res.ok) {
          setStatus("failed");
          return;
        }
        const data = (await res.json()) as { changed: boolean };
        setStatus("done");
        if (data.changed) startRefresh(() => router.refresh());
      })
      .catch(() => setStatus("failed"));
  }, [period, week, router]);

  if (status === "failed") return <span role="status" className="text-err">{failedLabel}</span>;
  return status === "fetching" || refreshing ? <span aria-live="polite" className="text-ink-3">{label}</span> : null;
}
