import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { buildMaintenanceText, getConsolidatedRange } from "@/lib/roster";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const aditamentos = await prisma.aditamento.findMany({
    include: {
      createdBy: { select: { id: true, name: true, username: true } },
    },
    orderBy: [{ publicationDate: "desc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({ aditamentos });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  if (!["ADMIN", "CONTINGENTE"].includes(session.role)) {
    return NextResponse.json(
      { error: "Apenas Operador Técnico ou do Contingente pode criar Aditamentos." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const number = String(body.number || "").trim().toUpperCase();
    const biNumber = String(body.biNumber || "").trim().toUpperCase();
    const publicationDate = String(body.publicationDate || "").trim();
    const startDate = String(body.startDate || "").trim();
    const endDate = String(body.endDate || startDate).trim();

    if (!number || !biNumber || !publicationDate || !startDate) {
      return NextResponse.json(
        { error: "Número do ADT, BI, data de publicação e data inicial são obrigatórios." },
        { status: 400 }
      );
    }

    let part3General = body.part3General ? String(body.part3General) : "";
    if (!part3General && body.autoMaintenance !== false) {
      const days = await getConsolidatedRange(startDate, endDate, { includeDrafts: true });
      part3General = buildMaintenanceText(days);
    }

    const aditamento = await prisma.aditamento.create({
      data: {
        number,
        biNumber,
        customHeaderLine: body.customHeaderLine
          ? String(body.customHeaderLine).trim().toUpperCase()
          : null,
        publicationDate,
        startDate,
        endDate,
        part2Instruction: String(body.part2Instruction || "S/A"),
        part3General: part3General || "S/A",
        part4Justice: String(body.part4Justice || "S/A"),
        status: body.status === "PUBLICADO" ? "PUBLICADO" : "RASCUNHO",
        createdById: session.id,
      },
    });

    return NextResponse.json({ aditamento }, { status: 201 });
  } catch (err) {
    console.error("Create aditamento error:", err);
    return NextResponse.json(
      { error: "Erro ao criar Aditamento." },
      { status: 500 }
    );
  }
}
