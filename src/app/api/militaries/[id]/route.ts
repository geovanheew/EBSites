import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const { id } = await context.params;
  try {
    const body = await req.json();
    const sectionIds: string[] | undefined = Array.isArray(body.sectionIds)
      ? body.sectionIds
      : undefined;

    const data: Record<string, unknown> = {};
    if (body.rank !== undefined) data.rank = String(body.rank).trim().toUpperCase();
    if (body.fullName !== undefined)
      data.fullName = String(body.fullName).trim().toUpperCase();
    if (body.warName !== undefined)
      data.warName = String(body.warName).trim().toUpperCase();
    if (body.boldIndices !== undefined) {
      data.boldIndices = Array.isArray(body.boldIndices)
        ? JSON.stringify(body.boldIndices)
        : String(body.boldIndices);
    }
    if (body.status !== undefined)
      data.status = String(body.status).trim().toUpperCase();
    if (body.statusNotes !== undefined)
      data.statusNotes = body.statusNotes ? String(body.statusNotes).trim() : null;
    if (body.workSector !== undefined)
      data.workSector = body.workSector ? String(body.workSector).trim().toUpperCase() : null;
    if (body.weekendOnly !== undefined)
      data.weekendOnly = Boolean(body.weekendOnly);
    if (body.priorityRoleIds !== undefined) {
      data.priorityRoleIds = Array.isArray(body.priorityRoleIds)
        ? JSON.stringify(body.priorityRoleIds)
        : String(body.priorityRoleIds);
    }
    if (body.restrictedRoleIds !== undefined) {
      data.restrictedRoleIds = Array.isArray(body.restrictedRoleIds)
        ? JSON.stringify(body.restrictedRoleIds)
        : String(body.restrictedRoleIds);
    }
    if (body.restrictedDutiesLeft !== undefined) {
      data.restrictedDutiesLeft =
        body.restrictedDutiesLeft === "" || body.restrictedDutiesLeft === null
          ? null
          : Math.max(1, Number(body.restrictedDutiesLeft));
    }

    if (sectionIds !== undefined) {
      await prisma.militarySection.deleteMany({ where: { militaryId: id } });
      data.sections = {
        create: sectionIds.map((sectionId) => ({ sectionId })),
      };
    }

    const military = await prisma.military.update({
      where: { id },
      data,
      include: {
        sections: { include: { section: true } },
      },
    });

    return NextResponse.json({ military });
  } catch (err) {
    console.error("Update military error:", err);
    return NextResponse.json(
      { error: "Erro ao atualizar militar." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  if (session.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Apenas o Operador Técnico pode excluir militares." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  try {
    await prisma.military.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete military error:", err);
    return NextResponse.json(
      { error: "Erro ao excluir militar." },
      { status: 500 }
    );
  }
}
