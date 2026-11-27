import type {
  ColumnIndicators,
  Note,
  ReportData,
  ReportInputs,
  ReportTemplateConfig,
} from './types';
import { brDayMonth, hours, joinPt, pct, weekdayPlural } from './format';

export const DEFAULT_INTERLOCUTION =
  'As atividades realizadas concentraram-se na interlocução com a direção da unidade, no suporte à parametrização da gestão de escalas junto às empresas médicas ativas e no acompanhamento das atividades dos médicos vinculados a essas empresas, com base nos relatórios de jornada disponíveis na plataforma.';

export const DEFAULT_MEETINGS_PURPOSE =
  'destinadas ao alinhamento de demandas operacionais, ao acompanhamento da evolução da utilização da plataforma e à comunicação com os responsáveis pela gestão da unidade hospitalar';

export function indicatorsFromData(data: ReportData): Record<string, ColumnIndicators> {
  return Object.fromEntries(data.columns.map(c => [c.name, { ...c.indicators }]));
}

/** Apontamentos sugeridos a partir dos detalhes calculados. */
export function suggestNotes(data: ReportData): Note[] {
  const notes: Note[] = [];

  data.columns.forEach(col => {
    const { indicators: ind, details } = col;
    const un = details.unassigned;

    if (un.count > 0) {
      const durations =
        un.by_duration.length === 1
          ? `de ${hours(un.by_duration[0].duration)}`
          : `${joinPt(un.by_duration.map(d => `${d.count} de ${hours(d.duration)}`))}`;
      const areas = joinPt(un.expertises);

      // Todos no mesmo dia da semana e horário? Vale citar as datas.
      const slots = new Set(un.dates.map(d => `${weekdayPlural(d)}|${d.slice(11, 16)}`));
      let when = '';
      if (slots.size === 1 && un.dates.length <= 6) {
        const [weekday, time] = Array.from(slots)[0].split('|');
        const days = un.dates.map(d => d.slice(8, 10));
        const month = un.dates[0].slice(5, 7);
        when = `, todos às ${weekday} às ${time} (${joinPt(days)}/${month}),`;
      }

      const head =
        un.by_duration.length === 1
          ? `há ${un.count} plantões de ${areas} ${durations} (${hours(un.hours)}, equivalentes a ${pct(un.count, ind.shifts)} das jornadas da empresa)`
          : `há ${un.count} plantões de ${areas} (${durations}, totalizando ${hours(un.hours)}, equivalentes a ${pct(un.count, ind.shifts)} das jornadas da empresa)`;

      notes.push({
        column: col.name,
        indicator: 'doctors',
        text: `${col.name}: ${head}${when} sem médico atribuído na escala. Os ${ind.doctors} médicos contabilizados são apenas os que constam nominalmente na escala. A situação permanece como pendência de parametrização, no âmbito do suporte às empresas médicas.`,
      });
    }

    if (details.overlaps.count > 0) {
      const o = details.overlaps;
      notes.push({
        column: col.name,
        indicator: 'shifts',
        text: `${col.name}: foram identificadas ${o.count} ${o.count === 1 ? 'ocorrência' : 'ocorrências'}, envolvendo ${o.doctors} ${o.doctors === 1 ? 'médico' : 'médicos'}, em que o mesmo médico possui um plantão e uma rotina (ou dois plantões) no mesmo dia e horário. Pode tratar-se de jornada simultânea prevista na escala, sendo o ponto sinalizado para conferência pela empresa médica.`,
      });
    }

    // Empresa que usa o registro, mas com jornadas em aberto.
    const usesCheckin = ind.registered + ind.partial > 0;
    if (usesCheckin && ind.unregistered > 0) {
      const u = details.unregistered;
      const from = u.first_date ? ` a partir de ${brDayMonth(u.first_date)}` : '';
      const none = details.doctors_without_registration;
      notes.push({
        column: col.name,
        indicator: 'unregistered',
        text: `${col.name}: ${ind.unregistered} jornadas sem registro de check-in e check-out (${u.day} ${u.day === 1 ? 'diurna' : 'diurnas'} e ${u.night} ${u.night === 1 ? 'noturna' : 'noturnas'}, equivalentes a ${pct(ind.unregistered, ind.shifts)} das jornadas da empresa), distribuídas ao longo do mês${from} e envolvendo ${u.doctors} ${u.doctors === 1 ? 'médico' : 'médicos'}${none > 0 ? `; ${none} ${none === 1 ? 'médico não registrou' : 'médicos não registraram'} nenhuma jornada no período` : ''}.`,
      });
    }
  });

  return notes;
}

export function suggestOpportunities(
  indicators: Record<string, ColumnIndicators>,
  columns: string[],
): string {
  const noCheckin = columns.filter(c => {
    const i = indicators[c];
    return i && i.shifts > 0 && i.registered + i.partial === 0;
  });
  const partialUse = columns.filter(c => {
    const i = indicators[c];
    return i && i.registered + i.partial > 0 && i.unregistered > 0;
  });
  const parts: string[] = [];
  if (noCheckin.length) {
    parts.push(
      `pela${noCheckin.length > 1 ? 's empresas' : ' empresa'} ${joinPt(noCheckin)}`,
    );
  }
  if (partialUse.length) {
    parts.push(`pelos médicos ${partialUse.length > 1 ? 'das empresas' : 'da empresa'} ${joinPt(partialUse)} sem registro`);
  }

  if (!parts.length) return '';
  return `O acompanhamento operacional permitiu identificar oportunidades de reforço na utilização dos recursos de registro de entrada e saída dos plantões ${joinPt(parts)}.`;
}

export function withUnassignedClause(text: string, data: ReportData): string {
  const anyUnassigned = data.columns.some(c => c.details.unassigned.count > 0);
  if (!text || !anyUnassigned) return text;
  return text.replace(/\.$/, ', bem como na atribuição de médicos a todos os plantões publicados.');
}

export function defaultInputs(
  data: ReportData,
  previous?: Partial<ReportInputs>,
): ReportInputs {
  const indicators = indicatorsFromData(data);
  const names = data.columns.map(c => c.name);
  return {
    competence: data.competence,
    invoice_number: '',
    issue_date: new Date().toISOString().slice(0, 10),
    interlocution_text: previous?.interlocution_text || DEFAULT_INTERLOCUTION,
    meetings_purpose: previous?.meetings_purpose || DEFAULT_MEETINGS_PURPOSE,
    meetings: [],
    support_extra: '',
    onboarding: '',
    onboarding_status: '',
    notes: suggestNotes(data),
    opportunities_text: withUnassignedClause(suggestOpportunities(indicators, names), data),
    indicators,
  };
}

export function emptyTemplate(): ReportTemplateConfig {
  return {
    issuer_name: '',
    issuer_logo: null,
    title: 'RELATÓRIO DE FECHAMENTO DE FATURAMENTO',
    service_object:
      'Prestação de Serviços de Licenciamento de Sistema Online de Escalas de Profissionais da Saúde',
    platform_name: 'Cobre-AÍ',
    contractor: '',
    unit_name: '',
    unit_acronym: '',
    unit_full_name: '',
    contract_number: '',
    management_contract_number: '',
    signer_name: '',
    signer_role: '',
    signer_email: '',
    signer_document: '',
    hospital_ids: [],
    columns: [],
  };
}
