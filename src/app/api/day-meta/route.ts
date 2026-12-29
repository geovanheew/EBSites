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
    const date = String(body.date || "").trim();
    const isHoliday = Boolean(body.isHoliday);
    const holidayName = body.holidayName ? String(body.holidayName).trim() : null;

    if (!date) {
      return NextResponse.json({ error: "Data obrigatória." }, { status: 400 });
    }

    const meta = await prisma.dayMeta.upsert({
      where: { date },
      update: { isHoliday, holidayName },
      create: { date, isHoliday, holidayName, published: true },
    });

    return NextResponse.json({ meta });
  } catch (err) {
    console.error("DayMeta error:", err);
    return NextResponse.json({ error: "Erro ao atualizar dia." }, { status: 500 });
  }
}
