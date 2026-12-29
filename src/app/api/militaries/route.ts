import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  const status = searchParams.get("status") || "";
  const sectionId = searchParams.get("sectionId") || "";
  const rank = searchParams.get("rank") || "";

  const militaries = await prisma.military.findMany({
    where: {
      ...(q
        ? {
            OR: [
              { warName: { contains: q } },
              { fullName: { contains: q } },
              { rank: { contains: q } },
            ],
          }
        : {}),
      ...(status ? { status } : {}),
      ...(rank ? { rank } : {}),
      ...(sectionId
        ? {
            sections: {
              some: { sectionId },
            },
          }
        : {}),
    },
    include: {
      sections: {
        include: { section: true },
      },
    },
    orderBy: [{ rank: "asc" }, { warName: "asc" }],
  });

  return NextResponse.json({ militaries });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  if (!["ADMIN", "CONTINGENTE", "PESSOAL"].includes(session.role)) {
    return NextResponse.json({ error: "Sem permissão." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const rank = String(body.rank || "").trim().toUpperCase();
    const fullName = String(body.fullName || "").trim().toUpperCase();
    const warName = String(body.warName || "").trim().toUpperCase();
    const boldIndices = Array.isArray(body.boldIndices)
      ? JSON.stringify(body.boldIndices)
      : String(body.boldIndices || "[]");
    const status = String(body.status || "ATIVO").trim().toUpperCase();
    const statusNotes = body.statusNotes ? String(body.statusNotes).trim() : null;
    const workSector = body.workSector ? String(body.workSector).trim().toUpperCase() : null;
    const weekendOnly = Boolean(body.weekendOnly);
    const priorityRoleIds = Array.isArray(body.priorityRoleIds)
      ? JSON.stringify(body.priorityRoleIds)
      : String(body.priorityRoleIds || "[]");
    const restrictedRoleIds = Array.isArray(body.restrictedRoleIds)
      ? JSON.stringify(body.restrictedRoleIds)
      : String(body.restrictedRoleIds || "[]");
    const restrictedDutiesLeft =
      body.restrictedDutiesLeft !== undefined &&
      body.restrictedDutiesLeft !== "" &&
      body.restrictedDutiesLeft !== null
        ? Math.max(1, Number(body.restrictedDutiesLeft))
        : null;
    const sectionIds: string[] = Array.isArray(body.sectionIds)
      ? body.sectionIds
      : [];

    if (!rank || !fullName || !warName) {
      return NextResponse.json(
        { error: "Posto/Graduação, Nome Completo e Nome de Guerra são obrigatórios." },
        { status: 400 }
      );
    }

    const military = await prisma.military.create({
      data: {
        rank,
        fullName,
        warName,
        boldIndices,
        status,
        statusNotes,
        workSector,
        weekendOnly,
        priorityRoleIds,
        restrictedRoleIds,
        restrictedDutiesLeft,
        sections: {
          create: sectionIds.map((sectionId) => ({ sectionId })),
        },
      },
      include: {
        sections: { include: { section: true } },
      },
    });

    return NextResponse.json({ military }, { status: 201 });
  } catch (err) {
    console.error("Create military error:", err);
    return NextResponse.json(
      { error: "Erro ao cadastrar militar." },
      { status: 500 }
    );
  }
}
