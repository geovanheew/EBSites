import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function GET() {
  const sections = await prisma.section.findMany({
    include: {
      _count: {
        select: { militaries: true, dutyRoles: true },
      },
    },
    orderBy: { name: "asc" },
  });
  return NextResponse.json({ sections });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Apenas o Operador Técnico pode criar seções." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    const code = String(body.code || name)
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "_");
    const color = String(body.color || "#4A5D23");
    const description = body.description ? String(body.description).trim() : null;
    const maxOnDutyPerDay =
      body.maxOnDutyPerDay !== undefined &&
      body.maxOnDutyPerDay !== "" &&
      body.maxOnDutyPerDay !== null
        ? Math.max(1, Number(body.maxOnDutyPerDay))
        : null;

    if (!name) {
      return NextResponse.json({ error: "Nome é obrigatório." }, { status: 400 });
    }

    const section = await prisma.section.create({
      data: { name, code, color, description, maxOnDutyPerDay },
    });
    return NextResponse.json({ section }, { status: 201 });
  } catch (err) {
    console.error("Create section error:", err);
    return NextResponse.json(
      { error: "Erro ao criar seção (verifique duplicidade)." },
      { status: 400 }
    );
  }
}
