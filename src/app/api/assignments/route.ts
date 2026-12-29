import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getConsolidatedRange } from "@/lib/roster";
import { getMonthDaysISO, isWeekendISO } from "@/lib/dates";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const startDate = searchParams.get("startDate");
  const endDate = searchParams.get("endDate");
  const month = searchParams.get("month"); // YYYY-MM

  if (month && /^\d{4}-\d{2}$/.test(month)) {
    const [y, m] = month.split("-").map(Number);
    const monthDays = getMonthDaysISO(y, m);
    const first = monthDays[0];
    const last = monthDays[monthDays.length - 1];

    const [assignments, dayMetas] = await Promise.all([
      prisma.dutyAssignment.findMany({
        where: { date: { gte: first, lte: last } },
        include: {
          military: true,
          dutyRole: { include: { section: true } },
        },
        orderBy: [{ date: "asc" }, { dutyRole: { sortOrder: "asc" } }, { slotIndex: "asc" }],
      }),
      prisma.dayMeta.findMany({
        where: { date: { gte: first, lte: last } },
      }),
    ]);

    return NextResponse.json({ month, days: monthDays, assignments, dayMetas });
  }

  if (startDate) {
    const days = await getConsolidatedRange(startDate, endDate || startDate, {
      includeDrafts: true,
    });
    return NextResponse.json({ days });
  }

  return NextResponse.json(
    { error: "Informe ?month=YYYY-MM ou ?startDate=YYYY-MM-DD." },
    { status: 400 }
  );
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const date = String(body.date || "").trim();
    const dutyRoleId = String(body.dutyRoleId || "").trim();
    const slotIndex = Math.max(0, Number(body.slotIndex) || 0);
    const militaryId = body.militaryId ? String(body.militaryId) : null;
    const customText = body.customText
      ? String(body.customText).trim().toUpperCase()
      : null;
    const isDraft = Boolean(body.isDraft);
    const notes = body.notes ? String(body.notes).trim() : null;

    if (!date || !dutyRoleId) {
      return NextResponse.json(
        { error: "Data e função são obrigatórios." },
        { status: 400 }
      );
    }

    // If neither military nor customText is provided, delete the slot assignment
    if (!militaryId && !customText) {
      await prisma.dutyAssignment.deleteMany({
        where: { date, dutyRoleId, slotIndex },
      });
      return NextResponse.json({ deleted: true });
    }

    // Check warnings: unavailable military or already scheduled on same date
    const warnings: string[] = [];
    if (militaryId) {
      const mil = await prisma.military.findUnique({
        where: { id: militaryId },
        include: { sections: { include: { section: true } } },
      });
      if (mil && mil.status !== "ATIVO") {
        warnings.push(
          `Atenção: ${mil.rank} ${mil.warName} está com status ${mil.status}${
            mil.statusNotes ? ` (${mil.statusNotes})` : ""
          }.`
        );
      }
      const sameDayOther = await prisma.dutyAssignment.findFirst({
        where: {
          date,
          militaryId,
          NOT: {
            AND: [{ dutyRoleId }, { slotIndex }],
          },
        },
        include: { dutyRole: true },
      });
      if (sameDayOther) {
        warnings.push(
          `Atenção: militar já escalado neste dia em "${sameDayOther.dutyRole.name}".`
        );
      }

      // Check weekend-only exception
      if (mil && mil.weekendOnly) {
        const dayMeta = await prisma.dayMeta.findUnique({ where: { date } });
        const isWkndOrHol = isWeekendISO(date) || Boolean(dayMeta?.isHoliday);
        if (!isWkndOrHol) {
          warnings.push(
            `Exceção: ${mil.rank} ${mil.warName} está configurado para tirar serviço apenas em fins de semana/feriados.`
          );
        }
      }

      // Check workSector conflict (max 1 military from the same work sector per day)
      if (mil && mil.workSector) {
        const sameSectorOther = await prisma.dutyAssignment.findFirst({
          where: {
            date,
            militaryId: { not: militaryId },
            military: {
              workSector: mil.workSector,
            },
          },
          include: {
            military: true,
            dutyRole: true,
          },
        });
        if (sameSectorOther && sameSectorOther.military) {
          warnings.push(
            `Conflito de setor (${mil.workSector}): ${sameSectorOther.military.rank} ${sameSectorOther.military.warName} já está escalado neste dia em "${sameSectorOther.dutyRole.name}" (máx. 1 por setor).`
          );
        }
      }

      // Check per-Section maxOnDutyPerDay limits (e.g., FUSEX max 2, Clínicas max 1)
      if (mil && mil.sections.length > 0) {
        for (const ms of mil.sections) {
          const maxAllowed = ms.section.maxOnDutyPerDay;
          if (maxAllowed !== null && maxAllowed !== undefined) {
            const countInSection = await prisma.dutyAssignment.count({
              where: {
                date,
                militaryId: { not: militaryId },
                military: {
                  sections: { some: { sectionId: ms.sectionId } },
                },
              },
            });
            if (countInSection >= maxAllowed) {
              warnings.push(
                `Limite da seção "${ms.section.name}" atingido: já há ${countInSection} militar(es) desta seção de serviço neste dia (máximo permitido: ${maxAllowed}).`
              );
            }
          }
        }
      }
    }

    const assignment = await prisma.dutyAssignment.upsert({
      where: {
        date_dutyRoleId_slotIndex: { date, dutyRoleId, slotIndex },
      },
      update: {
        militaryId,
        customText,
        isDraft,
        notes,
      },
      create: {
        date,
        dutyRoleId,
        slotIndex,
        militaryId,
        customText,
        isDraft,
        notes,
      },
      include: {
        military: true,
        dutyRole: true,
      },
    });

    return NextResponse.json({ assignment, warnings });
  } catch (err) {
    console.error("Upsert assignment error:", err);
    return NextResponse.json(
      { error: "Erro ao salvar alocação na escala." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  const date = searchParams.get("date");
  const dutyRoleId = searchParams.get("dutyRoleId");
  const slotIndex = searchParams.get("slotIndex");

  if (id) {
    await prisma.dutyAssignment.delete({ where: { id } }).catch(() => null);
    return NextResponse.json({ ok: true });
  }

  if (date && dutyRoleId && slotIndex !== null) {
    await prisma.dutyAssignment.deleteMany({
      where: { date, dutyRoleId, slotIndex: Number(slotIndex) },
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Parâmetros inválidos." }, { status: 400 });
}
