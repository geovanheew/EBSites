import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { addDaysISO, isWeekendISO } from "@/lib/dates";
import { getEffectiveAllowedRanks } from "@/lib/formatters";

function parseJsonArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const date = searchParams.get("date") || "";
  const dutyRoleId = searchParams.get("dutyRoleId") || "";
  const excludeMilitaryId = searchParams.get("excludeMilitaryId") || "";
  const limit = Math.min(10, Math.max(1, Number(searchParams.get("limit")) || 3));

  if (!date || !dutyRoleId) {
    return NextResponse.json(
      { error: "Informe date e dutyRoleId." },
      { status: 400 }
    );
  }

  const prev2 = addDaysISO(date, -2);
  const next2 = addDaysISO(date, 2);

  const [role, dayMeta, militaries, windowAssignments] = await Promise.all([
    prisma.dutyRole.findUnique({ where: { id: dutyRoleId } }),
    prisma.dayMeta.findUnique({ where: { date } }),
    prisma.military.findMany({
      where: { status: "ATIVO" },
      include: {
        sections: { include: { section: true } },
      },
    }),
    prisma.dutyAssignment.findMany({
      where: {
        date: { gte: prev2, lte: next2 },
        militaryId: { not: null },
      },
      include: {
        dutyRole: true,
        military: {
          include: {
            sections: { include: { section: true } },
          },
        },
      },
    }),
  ]);

  const isWkndOrHol = isWeekendISO(date) || Boolean(dayMeta?.isHoliday);

  // Analyze same-day assignments (excluding the military being replaced, since they are leaving!)
  const sameDayAssignments = windowAssignments.filter(
    (a) => a.date === date && a.militaryId && a.militaryId !== excludeMilitaryId
  );

  // Track who is on SOBREAVISO on this date (they ARE eligible to be pulled!)
  const sobreavisoIds = new Set<string>();
  const busySameDayIds = new Set<string>();
  const usedWorkSectors = new Set<string>();
  const sectionCounts = new Map<string, number>();

  for (const a of sameDayAssignments) {
    if (!a.militaryId || !a.military) continue;
    const isSobreaviso =
      a.dutyRole.code.toUpperCase().includes("SOBREAVISO") ||
      a.dutyRole.name.toUpperCase().includes("SOBREAVISO");

    if (isSobreaviso) {
      sobreavisoIds.add(a.militaryId);
    } else {
      busySameDayIds.add(a.militaryId);
    }

    if (!isSobreaviso) {
      if (a.military.workSector) {
        usedWorkSectors.add(a.military.workSector.toUpperCase());
      }
      for (const ms of a.military.sections) {
        sectionCounts.set(ms.sectionId, (sectionCounts.get(ms.sectionId) || 0) + 1);
      }
    }
  }

  // Track nearby (±2 days) duty counts to prefer rested militaries
  const nearbyDutyMap = new Map<string, string[]>();
  for (const a of windowAssignments) {
    if (a.date === date || !a.militaryId) continue;
    const arr = nearbyDutyMap.get(a.militaryId) || [];
    arr.push(a.date);
    nearbyDutyMap.set(a.militaryId, arr);
  }

  const candidates: {
    id: string;
    rank: string;
    warName: string;
    fullName: string;
    workSector: string | null;
    isSobreaviso: boolean;
    isPriority: boolean;
    sameSection: boolean;
    recentDuties: number;
    reasons: string[];
    score: number;
  }[] = [];

  const allowedRanks = role ? getEffectiveAllowedRanks(role.name, role.allowedRanks) : [];

  for (const m of militaries) {
    if (m.id === excludeMilitaryId) continue;
    if (busySameDayIds.has(m.id)) continue;

    // Enforce rank eligibility for this duty role
    if (allowedRanks.length > 0 && !allowedRanks.includes(m.rank.toUpperCase())) continue;

    // Enforce military behavior / exclusive post restriction
    const restrictedRoles = parseJsonArray(m.restrictedRoleIds);
    if (restrictedRoles.length > 0 && !restrictedRoles.includes(dutyRoleId)) continue;

    // Enforce weekendOnly exception
    if (m.weekendOnly && !isWkndOrHol) continue;

    // Enforce workSector limit (max 1 per sector per day)
    if (m.workSector && usedWorkSectors.has(m.workSector.toUpperCase())) continue;

    // Enforce Section.maxOnDutyPerDay rules (e.g., FUSEX max 2, Clínicas max 1)
    let violatesSectionLimit = false;
    for (const ms of m.sections) {
      const maxAllowed = ms.section.maxOnDutyPerDay;
      if (maxAllowed !== null && maxAllowed !== undefined) {
        const currentCount = sectionCounts.get(ms.sectionId) || 0;
        if (currentCount >= maxAllowed) {
          violatesSectionLimit = true;
          break;
        }
      }
    }
    if (violatesSectionLimit) continue;

    const isSobreaviso = sobreavisoIds.has(m.id);
    const isPriority = parseJsonArray(m.priorityRoleIds).includes(dutyRoleId);
    const sameSection = Boolean(
      role?.sectionId && m.sections.some((ms) => ms.sectionId === role.sectionId)
    );
    const recentDuties = (nearbyDutyMap.get(m.id) || []).length;

    let score = 0;
    const reasons: string[] = [];

    if (isSobreaviso) {
      score += 100;
      reasons.push("Em Sobreaviso hoje");
    }
    if (isPriority) {
      score += 50;
      reasons.push("Prioridade neste posto");
    }
    if (sameSection) {
      score += 30;
      reasons.push("Mesma seção do posto");
    }
    if (recentDuties === 0) {
      score += 15;
      reasons.push("Descansado (±2 dias livres)");
    } else {
      score -= recentDuties * 10;
      reasons.push(`${recentDuties} serviço(s) nos ±2 dias`);
    }

    candidates.push({
      id: m.id,
      rank: m.rank,
      warName: m.warName,
      fullName: m.fullName,
      workSector: m.workSector,
      isSobreaviso,
      isPriority,
      sameSection,
      recentDuties,
      reasons,
      score,
    });
  }

  candidates.sort((a, b) => b.score - a.score || a.warName.localeCompare(b.warName));

  return NextResponse.json({
    date,
    dutyRoleId,
    suggestions: candidates.slice(0, limit),
    totalEligible: candidates.length,
  });
}
