import type { ConsolidatedDay } from "./roster";
import { BLOCK_LABELS } from "./formatters";

function escapeXml(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function downloadBlob(content: string, filename: string, mime: string) {
  const blob = new Blob(["\uFEFF", content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Exports one or more consolidated roster days (e.g., an Aditamento) to a clean,
 * natively formatted Microsoft Excel (.xls) file.
 */
export function exportConsolidatedDaysToExcel(
  days: ConsolidatedDay[],
  filename: string,
  title?: string
) {
  const blockKeys: (keyof ConsolidatedDay["blocks"])[] = [
    "PARADA_DIARIA",
    "GUARDA_HMASP",
    "NAO_ENTRAM_EM_FORMA",
    "APOIO_EXTRA",
  ];

  const sectionsHtml = days
    .map((day) => {
      const rows: string[] = [];
      rows.push(
        `<tr><td colspan="4" style="background:#2f3b20;color:#ffffff;font-weight:bold;text-align:center;font-size:12pt;padding:6px;">${escapeXml(
          day.formattedHeader
        )}</td></tr>`
      );

      for (const bk of blockKeys) {
        const roles = day.blocks[bk];
        if (roles.length === 0) continue;

        rows.push(
          `<tr><td colspan="4" style="background:#e4e8dc;color:#181a18;font-weight:bold;text-align:center;font-size:10pt;padding:4px;">${escapeXml(
            BLOCK_LABELS[bk]
          )}</td></tr>`
        );

        for (const r of roles) {
          if (r.displayLayout === "THREE_COL") {
            rows.push(
              `<tr>
                <td style="font-weight:bold;background:#f8f9f7;padding:4px;">${escapeXml(r.name)}</td>
                <td style="text-align:center;padding:4px;">${escapeXml(r.slots[0]?.displayText || "")}</td>
                <td style="text-align:center;padding:4px;">${escapeXml(r.slots[1]?.displayText || "")}</td>
                <td style="text-align:center;padding:4px;">${escapeXml(r.slots[2]?.displayText || "")}</td>
              </tr>`
            );
          } else {
            const filled = r.slots
              .filter((s) => s.displayText)
              .map((s) => s.displayText)
              .join(" - ");
            rows.push(
              `<tr>
                <td style="font-weight:bold;background:#f8f9f7;padding:4px;">${escapeXml(r.name)}</td>
                <td colspan="3" style="text-align:center;padding:4px;">${escapeXml(
                  filled || r.defaultFixedText || ""
                )}</td>
              </tr>`
            );
          }
        }
      }

      return `<table border="1" cellspacing="0" cellpadding="4" style="border-collapse:collapse;font-family:Calibri,Arial,sans-serif;font-size:10pt;margin-bottom:16px;">${rows.join(
        ""
      )}</table>`;
    })
    .join("<br/>");

  const doc = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8" />
<style>
  td, th { border: 1px solid #333333; mso-number-format:"\\@"; }
</style>
</head>
<body>
  ${title ? `<h2 style="font-family:Calibri,Arial,sans-serif;">${escapeXml(title)}</h2>` : ""}
  ${sectionsHtml}
</body>
</html>`;

  downloadBlob(doc, filename.endsWith(".xls") ? filename : `${filename}.xls`, "application/vnd.ms-excel;charset=utf-8");
}

/**
 * Exports the Monthly Matrix (roles x days) to a clean Microsoft Excel (.xls) workbook.
 */
export function exportMonthlyMatrixToExcel(
  monthLabel: string,
  monthDays: string[],
  roles: { id: string; name: string }[],
  lookup: Map<
    string,
    { customText: string | null; military: { rank: string; warName: string } | null }[]
  >,
  filename: string
) {
  const headerCols = monthDays
    .map(
      (d) =>
        `<th style="background:#2f3b20;color:#ffffff;font-weight:bold;text-align:center;padding:4px;">${escapeXml(
          d.slice(8, 10)
        )}/${escapeXml(d.slice(5, 7))}</th>`
    )
    .join("");

  const bodyRows = roles
    .map((role) => {
      const cells = monthDays
        .map((d) => {
          const list = lookup.get(`${role.id}::${d}`) || [];
          const txt = list
            .map((a) => a.customText || (a.military ? `${a.military.rank} ${a.military.warName}` : ""))
            .filter(Boolean)
            .join(" / ");
          return `<td style="text-align:center;padding:3px;">${escapeXml(txt)}</td>`;
        })
        .join("");
      return `<tr><td style="font-weight:bold;background:#f3f4f6;padding:4px;">${escapeXml(
        role.name
      )}</td>${cells}</tr>`;
    })
    .join("");

  const doc = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8" />
<style>
  td, th { border: 1px solid #444444; font-family:Calibri,Arial,sans-serif; font-size:9.5pt; mso-number-format:"\\@"; }
</style>
</head>
<body>
  <h2 style="font-family:Calibri,Arial,sans-serif;">ESCALA MENSAL — ${escapeXml(monthLabel.toUpperCase())}</h2>
  <table border="1" cellspacing="0" cellpadding="4" style="border-collapse:collapse;">
    <thead>
      <tr>
        <th style="background:#2f3b20;color:#ffffff;font-weight:bold;text-align:left;padding:4px;">POSTO / FUNÇÃO</th>
        ${headerCols}
      </tr>
    </thead>
    <tbody>${bodyRows}</tbody>
  </table>
</body>
</html>`;

  downloadBlob(doc, filename.endsWith(".xls") ? filename : `${filename}.xls`, "application/vnd.ms-excel;charset=utf-8");
}
