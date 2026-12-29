import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getTodayISO } from "@/lib/dates";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const today = getTodayISO();

  const [
    totalMilitaries,
    activeMilitaries,
    unavailableMilitaries,
    totalRoles,
    todayAssignments,
    draftAssignments,
    recentAditamentos,
  ] = await Promise.all([
    prisma.military.count(),
    prisma.military.count({ where: { status: "ATIVO" } }),
    prisma.military.findMany({
      where: { NOT: { status: "ATIVO" } },
      select: { id: true, rank: true, warName: true, status: true, statusNotes: true },
      take: 10,
    }),
    prisma.dutyRole.count({ where: { active: true } }),
    prisma.dutyAssignment.count({ where: { date: today } }),
    prisma.dutyAssignment.count({ where: { isDraft: true } }),
    prisma.aditamento.findMany({
      orderBy: { updatedAt: "desc" },
      take: 5,
    }),
  ]);

  return NextResponse.json({
    today,
    stats: {
      totalMilitaries,
      activeMilitaries,
      unavailableCount: unavailableMilitaries.length,
      totalRoles,
      todayAssignments,
      draftAssignments,
    },
    unavailableMilitaries,
    recentAditamentos,
  });
}
