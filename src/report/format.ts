const MONTHS = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

const UNITS = [
  'zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito',
  'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis',
  'dezessete', 'dezoito', 'dezenove',
];
const TENS = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];

/** Número por extenso, no feminino (reuniões), até 99. */
export function inWordsFeminine(n: number): string {
  if (n < 0 || n > 99 || !Number.isInteger(n)) return String(n);
  const fem = (w: string) =>
    w === 'um' ? 'uma' : w === 'dois' ? 'duas' : w;
  if (n < 20) return fem(UNITS[n]);
  const t = Math.floor(n / 10);
  const u = n % 10;
  return u === 0 ? TENS[t] : `${TENS[t]} e ${fem(UNITS[u])}`;
}

export function monthName(competence: string): string {
  const m = Number(competence.slice(5, 7));
  return MONTHS[m - 1] ?? '';
}

export function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function year(competence: string): string {
  return competence.slice(0, 4);
}

/** "01 de Outubro a 31 de Outubro / 2026" */
export function competenceLabel(start: string, end: string): string {
  const m = capitalize(monthName(start.slice(0, 7)));
  return `${start.slice(8, 10)} de ${m} a ${end.slice(8, 10)} de ${m} / ${start.slice(0, 4)}`;
}

/** yyyy-MM-dd → dd/MM/yyyy */
export function brDate(iso: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

/** yyyy-MM-dd → dd/MM */
export function brDayMonth(iso: string): string {
  return brDate(iso).slice(0, 5);
}

export function int(n: number): string {
  return Math.round(n).toLocaleString('pt-BR');
}

export function hours(n: number): string {
  return `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h`;
}

export function pct(part: number, total: number): string {
  if (!total) return '0%';
  const value = (part / total) * 100;
  if (value === 0) return '0%';
  return `${value.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

/** ["a","b","c"] → "a, b e c" */
export function joinPt(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}`;
}

const SUPERSCRIPTS = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'];
export function superscript(n: number): string {
  return String(n)
    .split('')
    .map(d => SUPERSCRIPTS[Number(d)])
    .join('');
}

const WEEKDAYS = ['domingos', 'segundas-feiras', 'terças-feiras', 'quartas-feiras', 'quintas-feiras', 'sextas-feiras', 'sábados'];
export function weekdayPlural(isoDate: string): string {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

export function numberWordsCount(n: number, singular: string, plural: string) {
  return `${n} ${n === 1 ? singular : plural}`;
}
