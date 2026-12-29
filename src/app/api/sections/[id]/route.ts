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
      { error: "Apenas o Operador Técnico pode editar seções e regras." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  try {
    const body = await req.json();
    const data: Record<string, unknown> = {};
    if (body.name !== undefined) data.name = String(body.name).trim();
    if (body.color !== undefined) data.color = String(body.color);
    if (body.description !== undefined) {
      data.description = body.description ? String(body.description).trim() : null;
    }
    if (body.maxOnDutyPerDay !== undefined) {
      data.maxOnDutyPerDay =
        body.maxOnDutyPerDay === "" || body.maxOnDutyPerDay === null
          ? null
          : Math.max(1, Number(body.maxOnDutyPerDay));
    }

    const section = await prisma.section.update({
      where: { id },
      data,
    });
    return NextResponse.json({ section });
  } catch (err) {
    console.error("Update section error:", err);
    return NextResponse.json({ error: "Erro ao atualizar seção." }, { status: 500 });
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
  await prisma.section.delete({ where: { id } }).catch(() => null);
  return NextResponse.json({ ok: true });
}
