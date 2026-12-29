import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { buildSisbolNote, getConsolidatedRange } from "@/lib/roster";
import { getTodayISO } from "@/lib/dates";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  if (!["ADMIN", "PESSOAL", "CONTINGENTE"].includes(session.role)) {
    return NextResponse.json({ error: "Sem permissão." }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const startDate = searchParams.get("startDate") || getTodayISO();
  const endDate = searchParams.get("endDate") || startDate;
  const title = searchParams.get("title") || "";
  const includeMaintenance = searchParams.get("includeMaintenance") !== "false";
  const onlyAssigned = searchParams.get("onlyAssigned") !== "false";
  const includeDrafts = searchParams.get("includeDrafts") !== "false";
  const blocksParam = searchParams.get("blocks") || "";
  const blockFilter = blocksParam
    ? blocksParam.split(",").filter(Boolean)
    : undefined;

  const days = await getConsolidatedRange(startDate, endDate, { includeDrafts });
  const note = buildSisbolNote(days, {
    title,
    includeMaintenance,
    onlyAssigned,
    blockFilter,
  });

  return NextResponse.json({
    startDate,
    endDate,
    days,
    html: note.html,
    plain: note.plain,
  });
}
