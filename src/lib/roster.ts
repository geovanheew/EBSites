import { prisma } from "./prisma";
import {
  formatMilitaryDateWithWeekday,
  formatMilitaryShortDate,
  getDateRangeISO,
  isWeekendISO,
} from "./dates";
import {
  formatAdtName,
  formatSisbolHtmlName,
  formatSisbolPlainName,
  MilitaryDisplay,
} from "./formatters";

export interface ConsolidatedSlot {
  slotIndex: number;
  military: (MilitaryDisplay & { id: string; status: string }) | null;
  customText: string | null;
  isDraft: boolean;
  displayText: string;
}

export interface ConsolidatedRole {
  id: string;
  code: string;
  name: string;
  shortName: string | null;
  sectionId: string | null;
  sectionName: string | null;
  sectionColor: string | null;
  effectiveBlock: string;
  displayLayout: string; // SINGLE | THREE_COL | INLINE_LIST
  maxSlots: number;
  sortOrder: number;
  weekdayOnly: boolean;
  defaultFixedText: string | null;
  allowedRanks: string;
  isGuardMaintenanceEligible: boolean;
  slots: ConsolidatedSlot[];
}

export interface ConsolidatedDay {
  date: string;
  formattedHeader: string;
  shortDate: string;
  isWeekendOrHoliday: boolean;
  isHoliday: boolean;
  holidayName: string | null;
  blocks: {
    PARADA_DIARIA: ConsolidatedRole[];
    GUARDA_HMASP: ConsolidatedRole[];
    NAO_ENTRAM_EM_FORMA: ConsolidatedRole[];
    APOIO_EXTRA: ConsolidatedRole[];
  };
  maintenanceSdEvs: { id: string; warName: string; fullName: string }[];
  totalAssigned: number;
  draftCount: number;
}

export async function getConsolidatedRange(
  startDate: string,
  endDate: string,
  options?: { includeDrafts?: boolean }
): Promise<ConsolidatedDay[]> {
  const includeDrafts = options?.includeDrafts ?? true;
  const dates = getDateRangeISO(startDate, endDate);
  if (dates.length === 0) return [];

  const [roles, assignments, dayMetas] = await Promise.all([
    prisma.dutyRole.findMany({
      where: { active: true },
      include: { section: true },
    }),
    prisma.dutyAssignment.findMany({
      where: {
        date: { in: dates },
        ...(includeDrafts ? {} : { isDraft: false }),
      },
      include: {
        military: true,
      },
    }),
    prisma.dayMeta.findMany({
      where: { date: { in: dates } },
    }),
  ]);

  const metaByDate = new Map(dayMetas.map((m) => [m.date, m]));

  // Map assignments by `${date}::${dutyRoleId}::${slotIndex}`
  const assignMap = new Map<string, (typeof assignments)[number]>();
  for (const a of assignments) {
    assignMap.set(`${a.date}::${a.dutyRoleId}::${a.slotIndex}`, a);
  }

  return dates.map((date) => {
    const meta = metaByDate.get(date);
    const isHoliday = meta?.isHoliday ?? false;
    const isWeekendOrHoliday = isHoliday || isWeekendISO(date);

    const blocks: ConsolidatedDay["blocks"] = {
      PARADA_DIARIA: [],
      GUARDA_HMASP: [],
      NAO_ENTRAM_EM_FORMA: [],
      APOIO_EXTRA: [],
    };

    const maintenanceSet = new Map<string, { id: string; warName: string; fullName: string }>();
    let totalAssigned = 0;
    let draftCount = 0;

    for (const role of roles) {
      // Check if role has any assignment on this date
      const roleSlots: ConsolidatedSlot[] = [];
      let hasAnyAssignment = false;

      for (let slotIndex = 0; slotIndex < role.maxSlots; slotIndex++) {
        const a = assignMap.get(`${date}::${role.id}::${slotIndex}`);
        if (a && (a.military || a.customText)) {
          hasAnyAssignment = true;
          totalAssigned++;
          if (a.isDraft) draftCount++;

          const displayText = a.customText
            ? a.customText.toUpperCase()
            : a.military
            ? formatAdtName(a.military)
            : "";

          roleSlots.push({
            slotIndex,
            military: a.military
              ? {
                  id: a.military.id,
                  rank: a.military.rank,
                  fullName: a.military.fullName,
                  warName: a.military.warName,
                  boldIndices: a.military.boldIndices,
                  status: a.military.status,
                }
              : null,
            customText: a.customText ?? null,
            isDraft: a.isDraft,
            displayText,
          });

          // Pull SD EVs on guard maintenance eligible roles
          if (
            role.isGuardMaintenanceEligible &&
            a.military &&
            a.military.rank.toUpperCase() === "SD EV"
          ) {
            maintenanceSet.set(a.military.id, {
              id: a.military.id,
              warName: a.military.warName.toUpperCase(),
              fullName: a.military.fullName.toUpperCase(),
            });
          }
        } else {
          roleSlots.push({
            slotIndex,
            military: null,
            customText: null,
            isDraft: false,
            displayText: "",
          });
        }
      }

      // Skip weekday-only roles on weekends/holidays unless explicitly assigned
      if (isWeekendOrHoliday && role.weekdayOnly && !hasAnyAssignment) {
        continue;
      }

      const effectiveBlock =
        isWeekendOrHoliday && role.weekendBlock ? role.weekendBlock : role.block;
      const effectiveSortOrder =
        isWeekendOrHoliday && role.weekendSortOrder !== null
          ? role.weekendSortOrder
          : role.sortOrder;

      const consolidatedRole: ConsolidatedRole = {
        id: role.id,
        code: role.code,
        name: role.name,
        shortName: role.shortName,
        sectionId: role.sectionId,
        sectionName: role.section?.name ?? null,
        sectionColor: role.section?.color ?? null,
        effectiveBlock,
        displayLayout: role.displayLayout,
        maxSlots: role.maxSlots,
        sortOrder: effectiveSortOrder,
        weekdayOnly: role.weekdayOnly,
        defaultFixedText: role.defaultFixedText,
        allowedRanks: role.allowedRanks,
        isGuardMaintenanceEligible: role.isGuardMaintenanceEligible,
        slots: roleSlots,
      };

      if (effectiveBlock === "PARADA_DIARIA") {
        blocks.PARADA_DIARIA.push(consolidatedRole);
      } else if (effectiveBlock === "GUARDA_HMASP") {
        blocks.GUARDA_HMASP.push(consolidatedRole);
      } else if (effectiveBlock === "APOIO_EXTRA") {
        blocks.APOIO_EXTRA.push(consolidatedRole);
      } else {
        blocks.NAO_ENTRAM_EM_FORMA.push(consolidatedRole);
      }
    }

    blocks.PARADA_DIARIA.sort((a, b) => a.sortOrder - b.sortOrder);
    blocks.GUARDA_HMASP.sort((a, b) => a.sortOrder - b.sortOrder);
    blocks.NAO_ENTRAM_EM_FORMA.sort((a, b) => a.sortOrder - b.sortOrder);
    blocks.APOIO_EXTRA.sort((a, b) => a.sortOrder - b.sortOrder);

    return {
      date,
      formattedHeader: `ESCALA DE SERVIÇO PARA O DIA ${formatMilitaryDateWithWeekday(date)}`,
      shortDate: formatMilitaryShortDate(date),
      isWeekendOrHoliday,
      isHoliday,
      holidayName: meta?.holidayName ?? null,
      blocks,
      maintenanceSdEvs: Array.from(maintenanceSet.values()),
      totalAssigned,
      draftCount,
    };
  });
}

/**
 * Generates the automatic 3ª Parte maintenance text for a list of consolidated days.
 */
export function buildMaintenanceText(days: ConsolidatedDay[]): string {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const paragraphs: string[] = [];
  let idx = 0;

  for (const day of days) {
    if (day.maintenanceSdEvs.length === 0) continue;
    const letter = letters[idx % letters.length];
    idx++;
    const names = day.maintenanceSdEvs.map((m) => m.warName).join(" - ");
    paragraphs.push(
      `${letter}) OS MILITARES ABAIXO RELACIONADOS DEVERÃO SE APRESENTAR ÀS 06:00H PARA O PERMANÊNCIA AO ALOJ CB/SD PARA A MANUTENÇÃO NO DIA ${day.shortDate}:\nSD EV: ${names}`
    );
  }

  return paragraphs.length > 0 ? paragraphs.join("\n\n") : "S/A";
}

/**
 * Generates SISBOL-ready HTML (with <b> war names) and Plain Text for a consolidated date range.
 */
export function buildSisbolNote(
  days: ConsolidatedDay[],
  options?: {
    title?: string;
    includeMaintenance?: boolean;
    onlyAssigned?: boolean;
    blockFilter?: string[];
  }
): { html: string; plain: string } {
  const onlyAssigned = options?.onlyAssigned ?? true;
  const includeMaintenance = options?.includeMaintenance ?? true;
  const blockFilter = options?.blockFilter;

  const htmlParts: string[] = [];
  const plainParts: string[] = [];

  if (options?.title) {
    htmlParts.push(`<p><b>${options.title.toUpperCase()}</b></p>`);
    plainParts.push(options.title.toUpperCase());
    plainParts.push("");
  }

  const blockEntries: { key: keyof ConsolidatedDay["blocks"]; label: string }[] = [
    { key: "PARADA_DIARIA", label: "PARADA DIÁRIA (PRESENÇA OBRIGATÓRIA)" },
    { key: "GUARDA_HMASP", label: "GUARDA HMASP (PRESENÇA OBRIGATÓRIA)" },
    { key: "NAO_ENTRAM_EM_FORMA", label: "NÃO ENTRAM EM FORMA NA PARADA DIÁRIA" },
    { key: "APOIO_EXTRA", label: "APOIO COMPLEMENTAR" },
  ];

  for (const day of days) {
    htmlParts.push(`<p><b><u>${day.formattedHeader}</u></b></p>`);
    plainParts.push(day.formattedHeader);
    plainParts.push("=".repeat(day.formattedHeader.length));

    for (const b of blockEntries) {
      if (blockFilter && blockFilter.length > 0 && !blockFilter.includes(b.key)) {
        continue;
      }
      const roles = day.blocks[b.key].filter((role) => {
        if (!onlyAssigned) return true;
        return role.slots.some((s) => s.military || s.customText);
      });

      if (roles.length === 0) continue;

      htmlParts.push(`<p><b>${b.label}</b></p>`);
      plainParts.push("");
      plainParts.push(b.label);

      const listItemsHtml: string[] = [];
      for (const role of roles) {
        const filled = role.slots.filter((s) => s.military || s.customText);
        if (filled.length === 0) {
          listItemsHtml.push(`<li><b>${role.name}:</b> A DESIGNAR</li>`);
          plainParts.push(`- ${role.name}: A DESIGNAR`);
          continue;
        }

        const htmlNames = filled
          .map((s) =>
            s.customText
              ? s.customText.toUpperCase()
              : s.military
              ? formatSisbolHtmlName(s.military)
              : ""
          )
          .filter(Boolean)
          .join(" / ");

        const plainNames = filled
          .map((s) =>
            s.customText
              ? s.customText.toUpperCase()
              : s.military
              ? formatSisbolPlainName(s.military)
              : ""
          )
          .filter(Boolean)
          .join(" / ");

        listItemsHtml.push(`<li><b>${role.name}:</b> ${htmlNames}</li>`);
        plainParts.push(`- ${role.name}: ${plainNames}`);
      }

      htmlParts.push(`<ul>${listItemsHtml.join("")}</ul>`);
    }

    plainParts.push("");
  }

  if (includeMaintenance) {
    const maint = buildMaintenanceText(days);
    if (maint !== "S/A") {
      htmlParts.push(`<p><b>MANUTENÇÃO (APRESENTAÇÃO ÀS 06:00H)</b></p>`);
      const paragraphs = maint.split("\n\n");
      for (const p of paragraphs) {
        htmlParts.push(`<p>${p.replace(/\n/g, "<br/>")}</p>`);
      }
      plainParts.push("MANUTENÇÃO (APRESENTAÇÃO ÀS 06:00H)");
      plainParts.push(maint);
    }
  }

  return {
    html: htmlParts.join("\n"),
    plain: plainParts.join("\n").trim(),
  };
}
