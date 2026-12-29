import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getConsolidatedRange } from "@/lib/roster";
import { addDaysISO, getTodayISO } from "@/lib/dates";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const date = searchParams.get("date") || getTodayISO();
    const query = (searchParams.get("q") || "").trim().toUpperCase();

    const [days, config, aditamento, availableDatesRaw] = await Promise.all([
      getConsolidatedRange(date, date, { includeDrafts: false }),
      prisma.systemConfig.findUnique({ where: { id: "default" } }),
      prisma.aditamento.findFirst({
        where: {
          status: "PUBLICADO",
          startDate: { lte: date },
          endDate: { gte: date },
        },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.dutyAssignment.findMany({
        where: { isDraft: false },
        select: { date: true },
        distinct: ["date"],
        orderBy: { date: "asc" },
      }),
    ]);

    // If user searched for a war name, also find all upcoming/recent assignments for them
    let searchMatches: {
      date: string;
      roleName: string;
      block: string;
      rank: string;
      warName: string;
      fullName: string;
    }[] = [];

    if (query.length >= 2) {
      const from = addDaysISO(date, -7);
      const to = addDaysISO(date, 30);
      const matches = await prisma.dutyAssignment.findMany({
        where: {
          isDraft: false,
          date: { gte: from, lte: to },
          military: {
            OR: [
              { warName: { contains: query } },
              { fullName: { contains: query } },
            ],
          },
        },
        include: {
          military: true,
          dutyRole: true,
        },
        orderBy: [{ date: "asc" }, { dutyRole: { sortOrder: "asc" } }],
        take: 40,
      });

      searchMatches = matches
        .filter((m) => m.military)
        .map((m) => ({
          date: m.date,
          roleName: m.dutyRole.name,
          block: m.dutyRole.block,
          rank: m.military!.rank,
          warName: m.military!.warName,
          fullName: m.military!.fullName,
        }));
    }

    return NextResponse.json({
      date,
      day: days[0] ?? null,
      config,
      aditamento,
      availableDates: availableDatesRaw.map((d) => d.date),
      searchMatches,
    });
  } catch (err) {
    console.error("Public roster error:", err);
    return NextResponse.json(
      { error: "Erro ao carregar escala pública." },
      { status: 500 }
    );
  }
}
