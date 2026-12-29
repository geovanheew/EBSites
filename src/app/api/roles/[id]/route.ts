import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Apenas o Operador Técnico pode editar funções." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  try {
    const body = await req.json();
    const role = await prisma.dutyRole.update({
      where: { id },
      data: {
        ...(body.name !== undefined && { name: String(body.name).trim().toUpperCase() }),
        ...(body.shortName !== undefined && { shortName: body.shortName ? String(body.shortName).trim() : null }),
        ...(body.sectionId !== undefined && { sectionId: body.sectionId || null }),
        ...(body.block !== undefined && { block: String(body.block) }),
        ...(body.weekendBlock !== undefined && { weekendBlock: body.weekendBlock || null }),
        ...(body.displayLayout !== undefined && { displayLayout: String(body.displayLayout) }),
        ...(body.maxSlots !== undefined && { maxSlots: Math.max(1, Math.min(6, Number(body.maxSlots) || 1)) }),
        ...(body.sortOrder !== undefined && { sortOrder: Number(body.sortOrder) || 0 }),
        ...(body.weekendSortOrder !== undefined && {
          weekendSortOrder:
            body.weekendSortOrder === null || body.weekendSortOrder === ""
              ? null
              : Number(body.weekendSortOrder),
        }),
        ...(body.weekdayOnly !== undefined && { weekdayOnly: Boolean(body.weekdayOnly) }),
        ...(body.defaultFixedText !== undefined && {
          defaultFixedText: body.defaultFixedText
            ? String(body.defaultFixedText).trim().toUpperCase()
            : null,
        }),
        ...(body.allowedRanks !== undefined && {
          allowedRanks: Array.isArray(body.allowedRanks)
            ? JSON.stringify(body.allowedRanks)
            : String(body.allowedRanks || "[]"),
        }),
        ...(body.isGuardMaintenanceEligible !== undefined && {
          isGuardMaintenanceEligible: Boolean(body.isGuardMaintenanceEligible),
        }),
        ...(body.active !== undefined && { active: Boolean(body.active) }),
      },
      include: { section: true },
    });
    return NextResponse.json({ role });
  } catch (err) {
    console.error("Update role error:", err);
    return NextResponse.json({ error: "Erro ao atualizar função." }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") {
    return NextResponse.json({ error: "Sem permissão." }, { status: 403 });
  }

  const { id } = await context.params;
  try {
    await prisma.dutyRole.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete role error:", err);
    return NextResponse.json({ error: "Erro ao excluir função." }, { status: 500 });
  }
}
