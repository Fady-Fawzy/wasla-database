import { describe, expect, it } from "vitest";
import { localIsoDate } from "../../src/shared/utils/dates.js";

describe("localIsoDate", () => {
  it("is the day in Cairo, whatever time zone the server runs in", () => {
    // 00:30 in Cairo is still the evening before in UTC, which is what the hosted server's clock shows.
    expect(localIsoDate(new Date("2026-12-25T22:30:00Z"))).toBe("2026-12-26");
    expect(localIsoDate(new Date("2026-12-25T21:59:59Z"))).toBe("2026-12-25");
    // Summer time: three hours ahead of UTC.
    expect(localIsoDate(new Date("2026-07-31T21:10:00Z"))).toBe("2026-08-01");
  });
});
