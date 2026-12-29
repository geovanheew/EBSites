import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function GET() {
  const config = await prisma.systemConfig.upsert({
    where: { id: "default" },
    update: {},
    create: { id: "default" },
  });
  return NextResponse.json({ config });
}

export async function PATCH(req: Request) {
  const session = await getSession();
  if (!session || !["ADMIN", "CONTINGENTE"].includes(session.role)) {
    return NextResponse.json({ error: "Sem permissão." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const config = await prisma.systemConfig.upsert({
      where: { id: "default" },
      update: {
        ...(body.orgLine1 !== undefined && { orgLine1: String(body.orgLine1) }),
        ...(body.orgLine2 !== undefined && { orgLine2: String(body.orgLine2) }),
        ...(body.orgLine3 !== undefined && { orgLine3: String(body.orgLine3) }),
        ...(body.orgLine4 !== undefined && { orgLine4: String(body.orgLine4) }),
        ...(body.city !== undefined && { city: String(body.city) }),
        ...(body.defaultPreamble !== undefined && {
          defaultPreamble: String(body.defaultPreamble),
        }),
        ...(body.commanderName !== undefined && {
          commanderName: String(body.commanderName),
        }),
        ...(body.commanderRank !== undefined && {
          commanderRank: String(body.commanderRank),
        }),
        ...(body.commanderRole !== undefined && {
          commanderRole: String(body.commanderRole),
        }),
        ...(body.biAnchorNumber !== undefined && {
          biAnchorNumber: Math.max(1, Number(body.biAnchorNumber) || 1),
        }),
        ...(body.biAnchorDate !== undefined && {
          biAnchorDate: String(body.biAnchorDate),
        }),
        ...(body.adtSuffix !== undefined && {
          adtSuffix: String(body.adtSuffix).trim().toUpperCase() || "CONTG",
        }),
      },
      create: { id: "default" },
    });

    return NextResponse.json({ config });
  } catch (err) {
    console.error("Update config error:", err);
    return NextResponse.json({ error: "Erro ao salvar configurações." }, { status: 500 });
  }
}
