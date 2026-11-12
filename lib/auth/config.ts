export type AuthConfig = {
  origin: string;
  supabaseUrl: string;
  anonKey: string;
  secret: string;
  secure: boolean;
};

export function authConfig(): AuthConfig {
  const origin = process.env.MAW3ADY_APP_ORIGIN ?? "";
  const supabaseUrl = process.env.MAW3ADY_SUPABASE_URL ?? "";
  const anonKey = process.env.MAW3ADY_SUPABASE_ANON_KEY ?? "";
  const secret = process.env.MAW3ADY_AUTH_SECRET ?? "";
  const local = process.env.MAW3ADY_LOCAL_AUTH === "true";
  const hostedDevelopment = process.env.MAW3ADY_HOSTED_DEVELOPMENT === "true";
  try {
    if (local && hostedDevelopment) throw new Error();
    const app = new URL(origin);
    const api = new URL(supabaseUrl);
    for (const url of [app, api]) {
      if (
        url.username ||
        url.password ||
        url.search ||
        url.hash ||
        url.pathname !== "/"
      )
        throw new Error();
      if (local) {
        if (
          url.protocol !== "http:" ||
          url.hostname !== "127.0.0.1" ||
          Number(url.port) < 55420 ||
          Number(url.port) > 55589
        )
          throw new Error();
      } else if (!hostedDevelopment && url.protocol !== "https:")
        throw new Error();
    }
    if (
      hostedDevelopment &&
      (app.origin !== "http://127.0.0.1:3000" ||
        api.protocol !== "https:" ||
        api.port !== "" ||
        !/^[a-z]{20}\.supabase\.co$/.test(api.hostname))
    )
      throw new Error();
    if (app.origin === api.origin || !/^[A-Za-z0-9_-]{43,128}$/.test(secret))
      throw new Error();
    // Configured keys are not a source of user authorization. Reject privileged
    // keys even if an operator accidentally supplies one to this application.
    if (!anonKey.startsWith("sb_publishable_")) {
      const payload = JSON.parse(
        atob(anonKey.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")),
      ) as { role?: unknown };
      if (payload.role !== "anon") throw new Error();
    }
    return {
      origin: app.origin,
      supabaseUrl: api.origin,
      anonKey,
      secret,
      secure: !local && !hostedDevelopment,
    };
  } catch {
    throw new Error("Account configuration is unavailable");
  }
}

export function cookieName(name: string, secure: boolean) {
  return `${secure ? "__Host-" : ""}maw3ady-${name}`;
}

export function cookieSettings(secure: boolean) {
  return { httpOnly: true, secure, sameSite: "lax" as const, path: "/" };
}
