import { describe, expect, it } from "vitest";
import { Slots } from "@/lib/db";

/**
 * Supabase's transaction pooler breaks when postgres.js pipelines queries on one connection, so Brief never lets more
 * statements run than there are connections. Production pages fire many queries in parallel; this is the guard.
 */
describe("in-flight query cap", () => {
  it("never runs more than the pool size at once, and runs everything", async () => {
    const slots = new Slots(3);
    let running = 0;
    let peak = 0;
    const done: number[] = [];
    await Promise.all(
      Array.from({ length: 25 }, (_, i) =>
        slots.run(async () => {
          running++;
          peak = Math.max(peak, running);
          await new Promise((r) => setTimeout(r, 2 + (i % 4)));
          running--;
          done.push(i);
        }),
      ),
    );
    expect(peak).toBe(3);
    expect(done).toHaveLength(25);
    expect(slots.inFlight).toBe(0);
  });

  it("releases the slot when a query fails", async () => {
    const slots = new Slots(1);
    await expect(slots.run(async () => { throw new Error("boom"); })).rejects.toThrow("boom");
    expect(await slots.run(async () => "ok")).toBe("ok");
    expect(slots.inFlight).toBe(0);
  });
});
