"use server";
import { createClient } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";
import { z } from "zod";
import type { Database } from "@/types/database.types";
import { authConfig, cookieName } from "@/lib/auth/config";
import { validCsrf } from "@/lib/auth/policy";
import { catalogSchema as services } from "@/lib/services/policy";
import { catalogSchema as staff } from "@/lib/owner-staff/policy";
import { previewBearer } from "./identity";
import { uuid } from "./policy";

export type ChoicePage = {
  items: { id: string; name: string }[];
  next: { order: number; id: string } | null;
};
const optionsInput = z
  .object({
    shop_id: uuid,
    kind: z.enum(["services", "staff"]),
    cursor: z
      .object({ order: z.number().int().min(0).max(9999), id: uuid })
      .strict()
      .nullable(),
    csrfToken: z.string().length(64),
  })
  .strict();
// Existing private catalog reads, explicitly paged by the user. These choices
// confer no authority and are never combined into the preview's snapshot.
export async function previewOptions(raw: unknown): Promise<ChoicePage | null> {
  try {
    const input = optionsInput.parse(raw),
      config = authConfig(),
      jar = await cookies();
    if (
      !validCsrf(
        (await headers()).get("origin"),
        config.origin,
        input.csrfToken,
        jar.get(cookieName("csrf", config.secure))?.value,
      )
    )
      return null;
    const signal = AbortSignal.timeout(30000);
    const token = await previewBearer(config, jar.getAll(), signal);
    const client = createClient<Database>(config.supabaseUrl, config.anonKey, {
      accessToken: async () => token,
      global: {
        fetch: (url, init) =>
          fetch(url, { ...init, signal, cache: "no-store", redirect: "error" }),
      },
    });
    if (input.kind === "services") {
      const response = await client.rpc("owner_service_catalog", {
        shop_id: input.shop_id,
        filter: "active",
        page_size: 50,
        ...(input.cursor
          ? {
              cursor: {
                display_order: input.cursor.order,
                service_id: input.cursor.id,
              },
            }
          : {}),
      });
      const parsed = services.safeParse(response.data);
      if (response.error || !parsed.success) return null;
      return {
        items: parsed.data.items.map((s) => ({
          id: s.service_id,
          name: s.name,
        })),
        next: parsed.data.next_cursor
          ? {
              order: parsed.data.next_cursor.display_order,
              id: parsed.data.next_cursor.service_id,
            }
          : null,
      };
    }
    const response = await client.rpc("owner_staff_catalog", {
      shop_id: input.shop_id,
      filter: "active",
      page_size: 50,
      ...(input.cursor
        ? {
            cursor: {
              display_order: input.cursor.order,
              staff_id: input.cursor.id,
            },
          }
        : {}),
    });
    const parsed = staff.safeParse(response.data);
    if (response.error || !parsed.success) return null;
    return {
      items: parsed.data.items.map((s) => ({ id: s.staff_id, name: s.name })),
      next: parsed.data.next_cursor
        ? {
            order: parsed.data.next_cursor.display_order,
            id: parsed.data.next_cursor.staff_id,
          }
        : null,
    };
  } catch {
    return null;
  }
}
