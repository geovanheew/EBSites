import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { buildMaintenanceText, getConsolidatedRange } from "@/lib/roster";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const session = await getSession();

  const aditamento = await prisma.aditamento.findUnique({
    where: { id },
    include: {
      createdBy: { select: { id: true, name: true, username: true } },
    },
  });

  if (!aditamento) {
    return NextResponse.json({ error: "Aditamento não encontrado." }, { status: 404 });
  }

  // Public users can only view PUBLISHED aditamentos
  if (!session && aditamento.status !== "PUBLICADO") {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const [days, config] = await Promise.all([
    getConsolidatedRange(aditamento.startDate, aditamento.endDate, {
      includeDrafts: Boolean(session),
    }),
    prisma.systemConfig.findUnique({ where: { id: "default" } }),
  ]);

  const suggestedMaintenance = buildMaintenanceText(days);

  return NextResponse.json({ aditamento, days, config, suggestedMaintenance });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || !["ADMIN", "CONTINGENTE"].includes(session.role)) {
    return NextResponse.json({ error: "Sem permissão." }, { status: 403 });
  }

  const { id } = await context.params;
  try {
    const body = await req.json();
    const aditamento = await prisma.aditamento.update({
      where: { id },
      data: {
        ...(body.number !== undefined && { number: String(body.number).trim().toUpperCase() }),
        ...(body.biNumber !== undefined && { biNumber: String(body.biNumber).trim().toUpperCase() }),
        ...(body.customHeaderLine !== undefined && {
          customHeaderLine: body.customHeaderLine
            ? String(body.customHeaderLine).trim().toUpperCase()
            : null,
        }),
        ...(body.publicationDate !== undefined && { publicationDate: String(body.publicationDate) }),
        ...(body.startDate !== undefined && { startDate: String(body.startDate) }),
        ...(body.endDate !== undefined && { endDate: String(body.endDate) }),
        ...(body.part2Instruction !== undefined && { part2Instruction: String(body.part2Instruction) }),
        ...(body.part3General !== undefined && { part3General: String(body.part3General) }),
        ...(body.part4Justice !== undefined && { part4Justice: String(body.part4Justice) }),
        ...(body.status !== undefined && { status: String(body.status) }),
      },
    });

    // When publishing an Aditamento, also promote any draft assignments in its date range to definitive
    if (body.status === "PUBLICADO") {
      await prisma.dutyAssignment.updateMany({
        where: {
          date: { gte: aditamento.startDate, lte: aditamento.endDate },
          isDraft: true,
        },
        data: { isDraft: false },
      });
    }

    return NextResponse.json({ aditamento });
  } catch (err) {
    console.error("Update aditamento error:", err);
    return NextResponse.json({ error: "Erro ao atualizar Aditamento." }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session || !["ADMIN", "CONTINGENTE"].includes(session.role)) {
    return NextResponse.json({ error: "Sem permissão." }, { status: 403 });
  }

  const { id } = await context.params;
  await prisma.aditamento.delete({ where: { id } }).catch(() => null);
  return NextResponse.json({ ok: true });
}
