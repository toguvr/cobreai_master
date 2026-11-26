/**
 * Monta o relatório de fechamento como uma lista de blocos neutros. A
 * pré-visualização (HTML) e o .docx desenham estes mesmos blocos, então o
 * texto que aparece na tela é o texto que vai para o arquivo.
 */
import type {
  ColumnIndicators,
  IndicatorKey,
  ReportData,
  ReportInputs,
  ReportTemplateConfig,
} from './types';
import { INDICATOR_LABELS, INDICATOR_ORDER } from './types';
import {
  brDate,
  brDayMonth,
  competenceLabel,
  hours,
  inWordsFeminine,
  int,
  joinPt,
  monthName,
  pct,
  superscript,
  year,
} from './format';

export interface Cell {
  text: string;
  sup?: string;
  bold?: boolean;
}

export type Block =
  | { kind: 'logo'; dataUrl: string }
  | { kind: 'band' }
  | { kind: 'issuer'; text: string }
  | { kind: 'muted'; text: string; bold?: boolean }
  | { kind: 'label'; label: string; text: string }
  | { kind: 'title'; text: string }
  | { kind: 'h1'; text: string }
  | { kind: 'h2'; text: string }
  | { kind: 'h3'; text: string }
  | { kind: 'p'; text: string }
  | { kind: 'bullets'; items: string[] }
  | { kind: 'table'; header: string[]; rows: Cell[][]; widths: number[]; align: ('left' | 'center')[] }
  | { kind: 'small'; text: string }
  | { kind: 'spacer' }
  | { kind: 'signature'; name: string; role: string; issuer: string; date: string };

const ZERO: ColumnIndicators = {
  doctors: 0, shifts: 0, hours: 0, registered: 0, unregistered: 0, partial: 0, covered: 0,
};

function sum(values: ColumnIndicators[], key: IndicatorKey): number {
  return values.reduce((s, v) => s + (Number(v[key]) || 0), 0);
}

function plural(n: number, one: string, many: string) {
  return n === 1 ? one : many;
}

export function buildReportModel(
  template: ReportTemplateConfig,
  data: ReportData,
  inputs: ReportInputs,
): Block[] {
  const blocks: Block[] = [];
  const t = template;
  const month = monthName(inputs.competence);
  const yr = year(inputs.competence);
  const unit = t.unit_acronym || t.unit_name;
  const unitLong = t.unit_acronym ? `${t.unit_name} – ${t.unit_acronym}` : t.unit_name;
  const names = data.columns.map(c => c.name);
  const ind = names.map(n => inputs.indicators[n] ?? ZERO);
  const total: ColumnIndicators = {
    doctors: sum(ind, 'doctors'),
    shifts: sum(ind, 'shifts'),
    hours: sum(ind, 'hours'),
    registered: sum(ind, 'registered'),
    unregistered: sum(ind, 'unregistered'),
    partial: sum(ind, 'partial'),
    covered: sum(ind, 'covered'),
  };
  const kWords = inWordsFeminine(names.length);

  // ── Cabeçalho ─────────────────────────────────────────────
  if (t.issuer_logo) blocks.push({ kind: 'logo', dataUrl: t.issuer_logo });
  blocks.push({ kind: 'band' });
  blocks.push({ kind: 'issuer', text: t.issuer_name.toUpperCase() });
  blocks.push({
    kind: 'muted',
    bold: true,
    text: `Competência: ${competenceLabel(data.period.start, data.period.end)}`,
  });
  blocks.push({ kind: 'title', text: t.title });
  blocks.push({ kind: 'muted', bold: true, text: t.service_object });
  if (t.contractor) blocks.push({ kind: 'label', label: 'Contratante:', text: t.contractor });
  if (t.unit_name) {
    blocks.push({
      kind: 'label',
      label: 'Unidade Atendida:',
      text: [unitLong, t.unit_full_name && `(${t.unit_full_name})`].filter(Boolean).join(' '),
    });
  }
  if (t.contract_number) blocks.push({ kind: 'muted', bold: true, text: `CONTRATO Nº ${t.contract_number}` });
  if (t.management_contract_number) {
    blocks.push({ kind: 'muted', bold: true, text: `CONTRATO DE GESTÃO N° ${t.management_contract_number}` });
  }
  if (inputs.invoice_number) {
    blocks.push({ kind: 'muted', bold: true, text: `NOTA FISCAL NFSe N° ${inputs.invoice_number}` });
  }
  blocks.push({ kind: 'spacer' });

  // ── 1. Objeto ─────────────────────────────────────────────
  blocks.push({ kind: 'h1', text: '1. OBJETO EXECUTADO NO PERÍODO' });
  blocks.push({
    kind: 'p',
    text: `Durante o mês de ${month} de ${yr}, a ${t.issuer_name} deu continuidade às atividades de acompanhamento operacional, suporte assistido e monitoramento da utilização da plataforma ${t.platform_name} junto ao ${unitLong}.`,
  });
  if (inputs.interlocution_text.trim()) blocks.push({ kind: 'p', text: inputs.interlocution_text.trim() });
  blocks.push({
    kind: 'p',
    text: 'Também foram mantidas tratativas contínuas com os responsáveis pela gestão da unidade para alinhamento de demandas operacionais, comunicação e evolução dos fluxos de utilização da plataforma.',
  });

  // ── 2. Atividades ─────────────────────────────────────────
  blocks.push({ kind: 'h1', text: '2. ATIVIDADES REALIZADAS' });
  blocks.push({ kind: 'h2', text: '2.1 Eventos Administrativos' });

  const meetings = [...inputs.meetings].sort((a, b) => a.date.localeCompare(b.date));
  const n = meetings.length;
  const described = meetings.filter(m => m.description.trim());
  const purpose = inputs.meetings_purpose.trim();
  if (n === 0) {
    blocks.push({ kind: 'p', text: `Durante o mês de ${month} de ${yr}, não foram realizadas reuniões.` });
  } else {
    const verb = n === 1 ? 'foi realizada' : 'foram realizadas';
    const noun = plural(n, 'reunião', 'reuniões');
    const end = described.length ? ':' : '.';
    blocks.push({
      kind: 'p',
      text: `Durante o mês de ${month} de ${yr}, ${verb} ${n} (${inWordsFeminine(n)}) ${noun}${purpose ? `, ${purpose}` : ''}${end}`,
    });
    if (described.length) {
      blocks.push({
        kind: 'bullets',
        items: described.map((m, i) => {
          const mode = m.mode === 'presencial' ? 'Presencial' : 'On-line';
          const last = i === described.length - 1;
          return `${brDayMonth(m.date)} – ${mode}, ${m.description.trim().replace(/[.;]$/, '')}${last ? '.' : ';'}`;
        }),
      });
    }
  }

  blocks.push({
    kind: 'p',
    text: `Foi prestado suporte à parametrização da gestão de escalas junto às empresas médicas ativas na operação do ${unit}:`,
  });
  blocks.push({
    kind: 'bullets',
    items: data.columns.map((c, i) =>
      `${c.name}${c.description ? ` (${c.description})` : ''}${i === data.columns.length - 1 ? '.' : ';'}`,
    ),
  });
  blocks.push({
    kind: 'p',
    text: `O suporte contemplou orientação sobre os fluxos de cadastro, parametrização e publicação das escalas, com o objetivo de apoiar as empresas médicas na gestão de suas escalas na plataforma.${inputs.support_extra.trim() ? ` ${inputs.support_extra.trim()}` : ''}`,
  });

  blocks.push({ kind: 'h2', text: '2.2 Atividades dos Médicos Vinculados às Empresas Médicas Ativas' });
  blocks.push({
    kind: 'p',
    text: `Com base nos Relatórios de Jornada do período (${brDate(data.period.start)} a ${brDate(data.period.end)}) de cada empresa médica, apresenta-se a consolidação das atividades dos médicos com plantão no ${unit}:`,
  });

  // Notas de rodapé presas à célula (empresa × indicador).
  const notes = inputs.notes.filter(note => note.text.trim());
  const supFor = (column: string, key: IndicatorKey) =>
    notes
      .map((note, i) => (note.column === column && note.indicator === key ? superscript(i + 1) : ''))
      .filter(Boolean)
      .join(' ');

  const fmt = (key: IndicatorKey, v: number) => (key === 'hours' ? hours(v) : int(v));
  const rows: Cell[][] = INDICATOR_ORDER.map(key => [
    { text: INDICATOR_LABELS[key] },
    ...names.map((name, i) => ({ text: fmt(key, ind[i][key]), sup: supFor(name, key) || undefined })),
    { text: fmt(key, total[key]) },
  ]);
  rows.push([
    { text: '% de jornadas registradas' },
    ...ind.map(v => ({ text: pct(v.registered, v.shifts) })),
    { text: pct(total.registered, total.shifts) },
  ]);
  const colW = Math.floor(55 / (names.length + 1));
  blocks.push({
    kind: 'table',
    header: ['Indicador', ...names, 'Total'],
    rows,
    widths: [100 - colW * (names.length + 1), ...names.map(() => colW), colW],
    align: ['left', ...names.map(() => 'center' as const), 'center'],
  });
  blocks.push({
    kind: 'small',
    text: 'Considera-se jornada registrada aquela com check-in e check-out preenchidos; jornada com registro parcial é aquela com apenas o check-in. As jornadas cobertas correspondem às trocas de plantão.',
  });
  if (notes.length) {
    blocks.push({ kind: 'small', text: 'Apontamentos:' });
    notes.forEach((note, i) => blocks.push({ kind: 'small', text: `${superscript(i + 1)} ${note.text.trim()}` }));
  }

  // ── 3. Resultado ──────────────────────────────────────────
  const presencial = meetings.filter(m => m.mode === 'presencial').length;
  const online = n - presencial;
  const meetingBreak =
    n === 0
      ? ''
      : presencial && online
        ? ` (${inWordsFeminine(presencial)} ${plural(presencial, 'presencial', 'presenciais')} e ${inWordsFeminine(online)} on-line)`
        : presencial
          ? ` ${plural(n, 'presencial', 'presenciais')}`
          : ' on-line';
  const meetingPhrase = n
    ? `a realização de ${n} ${plural(n, 'reunião', 'reuniões')}${meetingBreak} com o ${unit}`
    : '';

  blocks.push({ kind: 'h1', text: '3. RESULTADO DAS ATIVIDADES' });
  blocks.push({
    kind: 'p',
    text: `As atividades realizadas durante o mês de ${month} de ${yr} deram continuidade ao processo de acompanhamento assistido e consolidação da operação da plataforma junto ao ${unit}.`,
  });
  const highlights = [
    meetingPhrase,
    `o suporte à parametrização da gestão de escalas junto às ${kWords} empresas médicas ativas (${joinPt(names)})`,
    inputs.onboarding.trim(),
    `o monitoramento de ${int(total.shifts)} plantões publicados (${int(total.hours)} horas) para ${int(total.doctors)} médicos`,
  ].filter(Boolean);
  blocks.push({ kind: 'p', text: `Destacam-se ${joinPt(highlights)}.` });

  const regBy = names.filter((_, i) => ind[i].registered > 0);
  const unregBy = names.filter((_, i) => ind[i].unregistered > 0);
  const regWho =
    total.registered > 0 && regBy.length === 1 ? `, todas da empresa ${regBy[0]}` : '';
  const unregList = unregBy.length
    ? ` (${unregBy.map(name => `${name}: ${int(inputs.indicators[name].unregistered)}`).join('; ')})`
    : '';
  const coveredText =
    total.covered === 0
      ? 'Não houve jornadas cobertas (trocas de plantão) no período.'
      : `Houve ${int(total.covered)} ${plural(total.covered, 'jornada coberta', 'jornadas cobertas')} (trocas de plantão) no período.`;
  blocks.push({
    kind: 'p',
    text: `No monitoramento das jornadas, foram registradas ${int(total.registered)} jornadas com check-in e check-out (${pct(total.registered, total.shifts)})${regWho}, além de ${int(total.partial)} jornadas com registro parcial (${pct(total.partial, total.shifts)}). As demais ${int(total.unregistered)} jornadas (${pct(total.unregistered, total.shifts)}) não tiveram registro de entrada e saída${unregList}. ${coveredText}`,
  });
  if (inputs.opportunities_text.trim()) blocks.push({ kind: 'p', text: inputs.opportunities_text.trim() });
  blocks.push({
    kind: 'p',
    text: `A ${t.issuer_name} manteve-se disponível durante todo o período para suporte técnico e orientação operacional, além de manter interlocução contínua com a direção do ${unit} para alinhamento das demandas e evolução da operação.`,
  });

  // ── 4. KPIs ───────────────────────────────────────────────
  blocks.push({ kind: 'h1', text: '4. SÍNTESE DE INDICADORES (KPIs) DO PERÍODO' });
  blocks.push({
    kind: 'p',
    text: 'Com o objetivo de proporcionar uma visão executiva e consolidada das atividades realizadas durante o período, apresenta-se abaixo a síntese dos principais indicadores operacionais, de suporte e acompanhamento da plataforma.',
  });

  const meetingDates = (mode: 'presencial' | 'online') =>
    meetings.filter(m => m.mode === mode).map(m => brDayMonth(m.date));
  const meetingObs = n
    ? [
        presencial && `${presencial} ${plural(presencial, 'presencial', 'presenciais')} (${joinPt(meetingDates('presencial'))})`,
        online && `${online} on-line (${joinPt(meetingDates('online'))})`,
      ].filter(Boolean).join(' e ')
    : 'Nenhuma no período';

  const byName = (key: IndicatorKey, sep = ' | ') =>
    names.map((name, i) => `${name} ${fmt(key, ind[i][key])}`).join(sep);
  const kpi = (cat: string, label: string, value: string, obs: string): Cell[] => [
    { text: cat }, { text: label }, { text: value }, { text: obs },
  ];

  const kpiRows: Cell[][] = [
    kpi('Gestão', `Reuniões Realizadas com o ${unit} e Empresas Médicas`, int(n), meetingObs),
    kpi('Suporte', 'Suporte à Parametrização de Escalas', 'Realizado', `Empresas médicas ativas: ${joinPt(names)}`),
    kpi(
      'Adoção',
      'Empresas Médicas Ativas',
      int(names.length),
      [joinPt(names), inputs.onboarding_status.trim()].filter(Boolean).join('; '),
    ),
    kpi('Operação', 'Médicos com Plantão', int(total.doctors), byName('doctors')),
    kpi('Operação', 'Plantões Publicados', int(total.shifts), `${int(total.hours)} horas (${byName('shifts')})`),
    kpi(
      'Monitoramento',
      'Jornadas Registradas (check-in e check-out)',
      `${int(total.registered)} (${pct(total.registered, total.shifts)})`,
      regBy.length
        ? regBy.map(name => {
            const v = inputs.indicators[name];
            return `${name}: ${int(v.registered)} de ${int(v.shifts)} (${pct(v.registered, v.shifts)})`;
          }).join(' | ')
        : 'Nenhum registro no período',
    ),
    kpi(
      'Monitoramento',
      'Jornadas Não Registradas',
      `${int(total.unregistered)} (${pct(total.unregistered, total.shifts)})`,
      unregBy.length
        ? unregBy.map(name => `${name}: ${int(inputs.indicators[name].unregistered)}`).join(' | ')
        : 'Nenhuma no período',
    ),
    kpi(
      'Monitoramento',
      'Jornadas com Registro Parcial',
      `${int(total.partial)} (${pct(total.partial, total.shifts)})`,
      names.filter((_, i) => ind[i].partial > 0).length
        ? `${joinPt(names.filter((_, i) => ind[i].partial > 0))}: somente check-in registrado`
        : 'Nenhuma no período',
    ),
    kpi(
      'Operação',
      'Jornadas Cobertas (Trocas de Plantão)',
      int(total.covered),
      total.covered === 0
        ? `Nenhuma ocorrência nas ${kWords} empresas`
        : names.filter((_, i) => ind[i].covered > 0).map(name => `${name}: ${int(inputs.indicators[name].covered)}`).join(' | '),
    ),
  ];

  // Pendências: só as que existem no período.
  const unassignedCols = data.columns.filter(c => c.details.unassigned.count > 0);
  const overlapCols = data.columns.filter(c => c.details.overlaps.count > 0);
  const totalUnassigned = unassignedCols.reduce((s, c) => s + c.details.unassigned.count, 0);
  const totalUnassignedH = unassignedCols.reduce((s, c) => s + c.details.unassigned.hours, 0);
  const totalOverlaps = overlapCols.reduce((s, c) => s + c.details.overlaps.count, 0);

  if (totalUnassigned) {
    kpiRows.push(
      kpi(
        'Pendências/Riscos',
        'Plantões sem Médico Atribuído',
        `${int(totalUnassigned)} (${hours(totalUnassignedH)})`,
        unassignedCols
          .map(c => `${c.name}: ${joinPt(c.details.unassigned.expertises)}, ${pct(c.details.unassigned.count, inputs.indicators[c.name]?.shifts ?? 0)} das jornadas da empresa`)
          .join(' | '),
      ),
    );
  }
  if (totalOverlaps) {
    kpiRows.push(
      kpi(
        'Pendências/Riscos',
        'Plantão e Rotina no Mesmo Horário',
        `${int(totalOverlaps)} ${plural(totalOverlaps, 'ocorrência', 'ocorrências')}`,
        overlapCols
          .map(c => `${c.name}: ${c.details.overlaps.doctors} ${plural(c.details.overlaps.doctors, 'médico', 'médicos')}, para conferência da empresa médica`)
          .join(' | '),
      ),
    );
  }

  blocks.push({
    kind: 'table',
    header: ['Categoria', 'Indicador (KPI)', 'Resultado do Período', 'Status / Observação'],
    rows: kpiRows,
    widths: [16, 22, 15, 47],
    align: ['center', 'center', 'center', 'left'],
  });

  blocks.push({ kind: 'h2', text: '4.1 Visão Executiva dos Indicadores' });
  blocks.push({ kind: 'h3', text: 'Gestão e Suporte' });
  blocks.push({
    kind: 'p',
    text: `${n ? `Foram realizadas ${n} ${plural(n, 'reunião', 'reuniões')}${meetingBreak} com o ${unit}, e prestado` : 'Foi prestado'} suporte à parametrização da gestão de escalas junto às ${kWords} empresas médicas ativas na operação (${joinPt(names)}).${inputs.onboarding.trim() ? ` Foram também realizados ${inputs.onboarding.trim()}.` : ''}`,
  });
  blocks.push({ kind: 'h3', text: 'Operação' });
  blocks.push({
    kind: 'p',
    text: `Foram publicados ${int(total.shifts)} plantões, totalizando ${int(total.hours)} horas, distribuídos entre ${int(total.doctors)} médicos das ${kWords} empresas médicas. ${coveredText}`,
  });
  blocks.push({ kind: 'h3', text: 'Monitoramento da Utilização' });
  const noCheckin = names.filter((_, i) => ind[i].shifts > 0 && ind[i].registered + ind[i].partial === 0);
  blocks.push({
    kind: 'p',
    text: `Foram registradas ${int(total.registered)} jornadas completas (${pct(total.registered, total.shifts)})${regWho}, e ${int(total.partial)} com registro parcial (${pct(total.partial, total.shifts)}).${noCheckin.length ? ` ${noCheckin.length > 1 ? 'As empresas' : 'A empresa'} ${joinPt(noCheckin)} não ${noCheckin.length > 1 ? 'apresentaram' : 'apresentou'} registros de check-in e check-out no período.` : ''} No total, ${int(total.unregistered)} jornadas ficaram sem registro (${pct(total.unregistered, total.shifts)}).`,
  });
  if (totalUnassigned || totalOverlaps) {
    blocks.push({ kind: 'h3', text: 'Pendências e Riscos' });
    // Uma frase por empresa, juntando as pendências dela.
    const items = data.columns
      .map(c => {
        const parts: string[] = [];
        const un = c.details.unassigned;
        const ov = c.details.overlaps;
        if (un.count) parts.push(`${int(un.count)} plantões sem médico atribuído (${int(un.hours)} horas)`);
        if (ov.count) parts.push(`${int(ov.count)} ${plural(ov.count, 'ocorrência', 'ocorrências')} de plantão e rotina no mesmo dia e horário para um mesmo médico`);
        return parts.length ? `na empresa ${c.name}, ${joinPt(parts)}` : '';
      })
      .filter(Boolean);
    blocks.push({ kind: 'p', text: `Permanecem sob acompanhamento, ${joinPt(items)}.` });
  }

  // ── 5. Declaração ─────────────────────────────────────────
  blocks.push({ kind: 'h1', text: '5. DECLARAÇÃO' });
  blocks.push({
    kind: 'p',
    text: `Declaramos, para os devidos fins, que as atividades e indicadores descritos neste relatório foram efetivamente executados e apurados durante o mês de ${month} de ${yr}, em conformidade com o objeto contratual de licenciamento e disponibilização de sistema online para gestão de escalas de profissionais da saúde junto ao ${unitLong}.`,
  });
  blocks.push({
    kind: 'signature',
    name: t.signer_name,
    role: t.signer_role,
    issuer: t.issuer_name,
    date: brDate(inputs.issue_date),
  });

  return blocks;
}
