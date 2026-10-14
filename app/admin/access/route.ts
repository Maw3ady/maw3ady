import { adminLanding } from "@/lib/admin/server";

export const dynamic = "force-dynamic";
export async function GET() {
  const authorized = await adminLanding();
  return Response.json(
    { authorized },
    {
      status: authorized ? 200 : 403,
      headers: {
        "Cache-Control": "private, no-store, max-age=0",
        Vary: "Cookie",
      },
    },
  );
}
