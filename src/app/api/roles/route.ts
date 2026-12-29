import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function GET() {
  const roles = await prisma.dutyRole.findMany({
    include: { section: true },
    orderBy: [{ block: "asc" }, { sortOrder: "asc" }],
  });
  return NextResponse.json({ roles });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Apenas o Operador Técnico pode criar funções de serviço." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const name = String(body.name || "").trim().toUpperCase();
    const code = String(body.code || name)
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "_");

    if (!name) {
      return NextResponse.json({ error: "Nome da função é obrigatório." }, { status: 400 });
    }

    const role = await prisma.dutyRole.create({
      data: {
        code,
        name,
        shortName: body.shortName ? String(body.shortName).trim() : null,
        sectionId: body.sectionId || null,
        block: String(body.block || "NAO_ENTRAM_EM_FORMA"),
        weekendBlock: body.weekendBlock || null,
        displayLayout: String(body.displayLayout || "SINGLE"),
        maxSlots: Math.max(1, Math.min(6, Number(body.maxSlots) || 1)),
        sortOrder: Number(body.sortOrder) || 50,
        weekendSortOrder:
          body.weekendSortOrder !== undefined && body.weekendSortOrder !== ""
            ? Number(body.weekendSortOrder)
            : null,
        weekdayOnly: Boolean(body.weekdayOnly),
        defaultFixedText: body.defaultFixedText
          ? String(body.defaultFixedText).trim().toUpperCase()
          : null,
        allowedRanks: Array.isArray(body.allowedRanks)
          ? JSON.stringify(body.allowedRanks)
          : String(body.allowedRanks || "[]"),
        isGuardMaintenanceEligible: Boolean(body.isGuardMaintenanceEligible),
        active: body.active !== undefined ? Boolean(body.active) : true,
      },
      include: { section: true },
    });

    return NextResponse.json({ role }, { status: 201 });
  } catch (err) {
    console.error("Create role error:", err);
    return NextResponse.json(
      { error: "Erro ao criar função de serviço." },
      { status: 400 }
    );
  }
}
