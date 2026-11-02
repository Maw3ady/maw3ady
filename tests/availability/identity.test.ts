import { afterEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { previewBearer } from "@/lib/availability/identity";
afterEach(() => {
  vi.unstubAllGlobals();
});
it("propagates the caller deadline to the actual provider fetch and never retries", async () => {
  const timer = new AbortController();
  const fetcher = vi.fn(
    (_url: string, init: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init.signal!.addEventListener(
          "abort",
          () => reject(new DOMException("Aborted", "AbortError")),
          { once: true },
        );
      }),
  );
  vi.stubGlobal("fetch", fetcher);
  const result = previewBearer(
    {
      origin: "http://offline.invalid",
      supabaseUrl: "http://offline.invalid",
      anonKey: "offline-public-key",
      secret: "offline-unused",
      secure: false,
    },
    [
      {
        name: "maw3ady-session",
        value: JSON.stringify({ access_token: "offline.synthetic.token" }),
      },
    ],
    timer.signal,
  );
  timer.abort();
  await expect(result).rejects.toMatchObject({ code: "preview_unavailable" });
  expect(fetcher).toHaveBeenCalledOnce();
  expect(fetcher.mock.calls[0][1].signal).toBe(timer.signal);
  expect(fetcher.mock.calls[0][1].cache).toBe("no-store");
});
