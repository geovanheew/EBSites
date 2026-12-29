import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const startDate = String(body.startDate || "");
    const endDate = String(body.endDate || startDate);
    const isDraft = Boolean(body.isDraft); // false = efetivar escala definitiva

    if (!startDate) {
      return NextResponse.json({ error: "Informe a data." }, { status: 400 });
    }

    const result = await prisma.dutyAssignment.updateMany({
      where: {
        date: { gte: startDate, lte: endDate },
      },
      data: { isDraft },
    });

    return NextResponse.json({ updatedCount: result.count });
  } catch (err) {
    console.error("Publish assignments error:", err);
    return NextResponse.json(
      { error: "Erro ao atualizar status da escala." },
      { status: 500 }
    );
  }
}
