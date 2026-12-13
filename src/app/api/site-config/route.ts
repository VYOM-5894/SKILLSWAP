import { NextResponse } from "next/server";
import { getPublicSiteSettings } from "@/lib/admin";
import { getDb } from "@/lib/db";

export async function GET() {
  const db = getDb();
  const settings = getPublicSiteSettings(db);
  return NextResponse.json(
    {
      announcementBanner: settings.announcement_banner || "",
      maintenanceMode: settings.maintenance_mode === "on",
      allowRegistrations: settings.allow_registrations !== "false",
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
