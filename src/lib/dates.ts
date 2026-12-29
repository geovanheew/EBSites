const MONTHS_UPPER = [
  "JANEIRO",
  "FEVEREIRO",
  "MARÇO",
  "ABRIL",
  "MAIO",
  "JUNHO",
  "JULHO",
  "AGOSTO",
  "SETEMBRO",
  "OUTUBRO",
  "NOVEMBRO",
  "DEZEMBRO",
];

const MONTHS_SHORT_UPPER = [
  "JAN",
  "FEV",
  "MAR",
  "ABR",
  "MAI",
  "JUN",
  "JUL",
  "AGO",
  "SET",
  "OUT",
  "NOV",
  "DEZ",
];

const WEEKDAYS_UPPER = [
  "DOMINGO",
  "SEGUNDA-FEIRA",
  "TERÇA-FEIRA",
  "QUARTA-FEIRA",
  "QUINTA-FEIRA",
  "SEXTA-FEIRA",
  "SÁBADO",
];

const WEEKDAYS_SHORT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export function parseISODate(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getTodayISO(): string {
  return toISODate(new Date());
}

export function addDaysISO(dateStr: string, days: number): string {
  const dt = parseISODate(dateStr);
  dt.setDate(dt.getDate() + days);
  return toISODate(dt);
}

export function getDateRangeISO(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  if (!startDate) return dates;
  const start = parseISODate(startDate);
  const end = parseISODate(endDate || startDate);
  if (end < start) return [startDate];

  const cur = new Date(start);
  let guard = 0;
  while (cur <= end && guard < 62) {
    dates.push(toISODate(cur));
    cur.setDate(cur.getDate() + 1);
    guard++;
  }
  return dates;
}

export function isWeekendISO(dateStr: string): boolean {
  const day = parseISODate(dateStr).getDay();
  return day === 0 || day === 6;
}

export function formatMilitaryFullDate(dateStr: string): string {
  const dt = parseISODate(dateStr);
  const day = String(dt.getDate()).padStart(2, "0");
  const month = MONTHS_UPPER[dt.getMonth()];
  const year = dt.getFullYear();
  return `${day} DE ${month} DE ${year}`;
}

export function formatMilitaryDateWithWeekday(dateStr: string): string {
  const dt = parseISODate(dateStr);
  const day = String(dt.getDate()).padStart(2, "0");
  const month = MONTHS_UPPER[dt.getMonth()];
  const year = dt.getFullYear();
  const weekday = WEEKDAYS_UPPER[dt.getDay()];
  return `${day} DE ${month} DE ${year} (${weekday})`;
}

export function formatMilitaryShortDate(dateStr: string): string {
  const dt = parseISODate(dateStr);
  const day = String(dt.getDate()).padStart(2, "0");
  const month = MONTHS_SHORT_UPPER[dt.getMonth()];
  const year = String(dt.getFullYear()).slice(-2);
  return `${day} ${month} ${year}`;
}

export function formatBRDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-");
  if (!y || !m || !d) return dateStr;
  return `${d}/${m}/${y}`;
}

export function getWeekdayShort(dateStr: string): string {
  return WEEKDAYS_SHORT[parseISODate(dateStr).getDay()];
}

export function getMonthDaysISO(year: number, month: number): string[] {
  const days: string[] = [];
  const total = new Date(year, month, 0).getDate();
  for (let d = 1; d <= total; d++) {
    days.push(`${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
  }
  return days;
}

/**
 * Semi-automatic BI number calculator: counts business days (Mon-Fri)
 * from anchorDate to targetDate and offsets anchorNumber accordingly.
 */
export function computeSuggestedBI(
  targetDate: string,
  anchorDate: string,
  anchorNumber: number
): number {
  if (!targetDate || !anchorDate) return anchorNumber;
  const start = parseISODate(anchorDate);
  const end = parseISODate(targetDate);
  if (toISODate(start) === toISODate(end)) return anchorNumber;

  const forward = end > start;
  const cur = new Date(start);
  let businessDays = 0;
  let guard = 0;

  while (toISODate(cur) !== toISODate(end) && guard < 1500) {
    cur.setDate(cur.getDate() + (forward ? 1 : -1));
    const dow = cur.getDay();
    if (dow !== 0 && dow !== 6) {
      businessDays += forward ? 1 : -1;
    }
    guard++;
  }

  return Math.max(1, anchorNumber + businessDays);
}
