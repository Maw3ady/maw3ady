import { describe, expect, it } from "vitest";

import { GET } from "./route";

describe("GET /api/health", () => {
  it("returns only the public healthy status without cacheable configuration", async () => {
    const response = GET();
    const body: unknown = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body).toEqual({ status: "ok" });
    expect(Object.keys(body as Record<string, unknown>)).toEqual(["status"]);
  });
});
