import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authConfig, cookieName, cookieSettings } from "./config";

const hostedApi = "https://jaqeqcybxbknzmnlvfhu.supabase.co";

beforeEach(() => {
  vi.stubEnv("MAW3ADY_APP_ORIGIN", "http://127.0.0.1:3000");
  vi.stubEnv("MAW3ADY_SUPABASE_URL", hostedApi);
  vi.stubEnv("MAW3ADY_SUPABASE_ANON_KEY", "sb_publishable_fixture_only");
  vi.stubEnv("MAW3ADY_AUTH_SECRET", "a".repeat(43));
  vi.stubEnv("MAW3ADY_LOCAL_AUTH", "false");
  vi.stubEnv("MAW3ADY_HOSTED_DEVELOPMENT", "true");
});
afterEach(() => vi.unstubAllEnvs());

describe("explicit hosted development configuration", () => {
  it("permits only the documented loopback app with a hosted HTTPS API", () => {
    const config = authConfig();
    expect(config.origin).toBe("http://127.0.0.1:3000");
    expect(config.supabaseUrl).toBe(hostedApi);
    expect(cookieSettings(config.secure)).toEqual({
      httpOnly: true,
      secure: false,
      sameSite: "lax",
      path: "/",
    });
    expect(cookieName("session", config.secure)).toBe("maw3ady-session");
  });

  it.each([
    "http://localhost:3000",
    "http://127.0.0.1:3001",
    "http://0.0.0.0:3000",
    "http://example.com:3000",
    "https://maw3ady.com",
    "http://127.0.0.1:3000/account",
    "http://127.0.0.1:3000/?token=fixture",
  ])("rejects an unapproved development app origin: %s", (origin) => {
    vi.stubEnv("MAW3ADY_APP_ORIGIN", origin);
    expect(authConfig).toThrow("Account configuration is unavailable");
  });

  it.each([
    "http://jaqeqcybxbknzmnlvfhu.supabase.co",
    "http://127.0.0.1:55421",
    "https://jaqeqcybxbknzmnlvfhu.supabase.co.evil.invalid",
    "https://jaqeqcybxbknzmnlvfhu.supabase.co:8443",
    `${hostedApi}/rest/v1`,
    `${hostedApi}/#fixture`,
  ])("rejects an unsafe hosted API origin: %s", (url) => {
    vi.stubEnv("MAW3ADY_SUPABASE_URL", url);
    expect(authConfig).toThrow("Account configuration is unavailable");
  });

  it("keeps disposable local mode separate and its port fence intact", () => {
    vi.stubEnv("MAW3ADY_LOCAL_AUTH", "true");
    expect(authConfig).toThrow();
    vi.stubEnv("MAW3ADY_HOSTED_DEVELOPMENT", "false");
    vi.stubEnv("MAW3ADY_APP_ORIGIN", "http://127.0.0.1:55425");
    expect(authConfig).toThrow();
    vi.stubEnv("MAW3ADY_SUPABASE_URL", "http://127.0.0.1:55421");
    expect(authConfig().secure).toBe(false);
    vi.stubEnv("MAW3ADY_APP_ORIGIN", "http://127.0.0.1:3000");
    expect(authConfig).toThrow();
  });

  it("retains HTTPS and Secure host-only cookies outside explicit development", () => {
    vi.stubEnv("MAW3ADY_HOSTED_DEVELOPMENT", "false");
    expect(authConfig).toThrow();
    vi.stubEnv("MAW3ADY_APP_ORIGIN", "https://maw3ady.com");
    const config = authConfig();
    expect(cookieName("session", config.secure)).toBe("__Host-maw3ady-session");
    expect(cookieSettings(config.secure).secure).toBe(true);
  });

  it("continues rejecting privileged keys and weak cookie secrets", () => {
    vi.stubEnv("MAW3ADY_SUPABASE_ANON_KEY", "sb_secret_fixture_only");
    expect(authConfig).toThrow();
    const payload = btoa(JSON.stringify({ role: "service_role" }));
    vi.stubEnv("MAW3ADY_SUPABASE_ANON_KEY", `fixture.${payload}.fixture`);
    expect(authConfig).toThrow();
    vi.stubEnv("MAW3ADY_SUPABASE_ANON_KEY", "sb_publishable_fixture_only");
    vi.stubEnv("MAW3ADY_AUTH_SECRET", "short");
    expect(authConfig).toThrow();
  });
});
