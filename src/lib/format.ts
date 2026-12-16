/**
 * Formatação pt-BR (isomórfica). Fuso horário de referência: America/Sao_Paulo.
 */

export const APP_TIME_ZONE = "America/Sao_Paulo";
const LOCALE = "pt-BR";

const currencyFormatter = new Intl.NumberFormat(LOCALE, { style: "currency", currency: "BRL" });
const compactCurrencyFormatter = new Intl.NumberFormat(LOCALE, {
  style: "currency",
  currency: "BRL",
  notation: "compact",
  maximumFractionDigits: 1,
});
const integerFormatter = new Intl.NumberFormat(LOCALE);
const dateFormatter = new Intl.DateTimeFormat(LOCALE, { dateStyle: "short", timeZone: APP_TIME_ZONE });
const dateLongFormatter = new Intl.DateTimeFormat(LOCALE, {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: APP_TIME_ZONE,
});
const dateTimeFormatter = new Intl.DateTimeFormat(LOCALE, {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: APP_TIME_ZONE,
});
/** Datas sem horário (colunas `date`) são armazenadas em UTC à meia-noite. */
const dateOnlyFormatter = new Intl.DateTimeFormat(LOCALE, { dateStyle: "short", timeZone: "UTC" });
const relativeFormatter = new Intl.RelativeTimeFormat(LOCALE, { numeric: "auto" });

type DateInput = Date | string | number | null | undefined;

function toDate(value: DateInput): Date | null {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatCurrency(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";
  const numeric = typeof value === "string" ? Number(value) : value;
  return Number.isFinite(numeric) ? currencyFormatter.format(numeric) : "—";
}

export function formatCompactCurrency(value: number | null | undefined): string {
  return value === null || value === undefined ? "—" : compactCurrencyFormatter.format(value);
}

export function formatNumber(value: number | null | undefined): string {
  return value === null || value === undefined ? "—" : integerFormatter.format(value);
}

export function formatDate(value: DateInput): string {
  const date = toDate(value);
  return date ? dateFormatter.format(date) : "—";
}

export function formatDateLong(value: DateInput): string {
  const date = toDate(value);
  return date ? dateLongFormatter.format(date) : "—";
}

export function formatDateTime(value: DateInput): string {
  const date = toDate(value);
  return date ? dateTimeFormatter.format(date) : "—";
}

export function formatDateOnly(value: DateInput): string {
  const date = toDate(value);
  return date ? dateOnlyFormatter.format(date) : "—";
}

export function formatRelative(value: DateInput, now: Date = new Date()): string {
  const date = toDate(value);
  if (!date) return "—";
  const diffSeconds = Math.round((date.getTime() - now.getTime()) / 1000);
  const abs = Math.abs(diffSeconds);
  if (abs < 60) return relativeFormatter.format(diffSeconds, "second");
  if (abs < 3600) return relativeFormatter.format(Math.round(diffSeconds / 60), "minute");
  if (abs < 86_400) return relativeFormatter.format(Math.round(diffSeconds / 3600), "hour");
  if (abs < 30 * 86_400) return relativeFormatter.format(Math.round(diffSeconds / 86_400), "day");
  return formatDate(date);
}

/** Identificador legível com prefixo (ex.: LD-000042). */
export function formatCode(prefix: string, value: number): string {
  return `${prefix}-${String(value).padStart(6, "0")}`;
}

/** Converte "YYYY-MM-DD" para Date UTC (colunas `date`). */
export function parseDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

/** Converte Date (UTC) em "YYYY-MM-DD" para campos <input type="date">. */
export function toDateInputValue(value: DateInput): string {
  const date = toDate(value);
  return date ? date.toISOString().slice(0, 10) : "";
}

/** Converte Date em "YYYY-MM-DDTHH:mm" no fuso da aplicação para <input type="datetime-local">. */
export function toDateTimeInputValue(value: DateInput): string {
  const date = toDate(value);
  if (!date) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  const hour = get("hour") === "24" ? "00" : get("hour");
  return `${get("year")}-${get("month")}-${get("day")}T${hour}:${get("minute")}`;
}
