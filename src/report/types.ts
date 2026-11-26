/** Parte fixa (modelo) — espelha IReportTemplateConfig do back. */
export interface ReportColumnConfig {
  name: string;
  description: string;
  expertise_ids: string[];
}

export interface ReportTemplateConfig {
  issuer_name: string;
  issuer_logo: string | null;
  title: string;
  service_object: string;
  platform_name: string;
  contractor: string;
  unit_name: string;
  unit_acronym: string;
  unit_full_name: string;
  contract_number: string;
  management_contract_number: string;
  signer_name: string;
  signer_role: string;
  hospital_ids: string[];
  columns: ReportColumnConfig[];
}

export interface ReportTemplateResponse {
  config: ReportTemplateConfig;
  configured: boolean;
  updated_at: string | null;
}

export interface ColumnIndicators {
  doctors: number;
  shifts: number;
  hours: number;
  registered: number;
  unregistered: number;
  partial: number;
  covered: number;
}

export interface ColumnDetails {
  unassigned: {
    count: number;
    hours: number;
    by_duration: { duration: number; count: number }[];
    expertises: string[];
    dates: string[];
  };
  overlaps: { count: number; doctors: number };
  unregistered: {
    day: number;
    night: number;
    doctors: number;
    first_date: string | null;
  };
  doctors_without_registration: number;
}

export interface ReportColumnData {
  name: string;
  description: string;
  indicators: ColumnIndicators;
  details: ColumnDetails;
}

export interface ReportData {
  competence: string;
  period: { start: string; end: string };
  columns: ReportColumnData[];
}

export type IndicatorKey = keyof ColumnIndicators;

export type MeetingMode = 'presencial' | 'online';

export interface Meeting {
  date: string; // yyyy-MM-dd
  mode: MeetingMode;
  description: string;
}

export interface Note {
  column: string; // nome da coluna
  indicator: IndicatorKey;
  text: string;
}

/** Parte variável — preenchida a cada geração. */
export interface ReportInputs {
  competence: string;
  invoice_number: string;
  issue_date: string; // yyyy-MM-dd
  interlocution_text: string;
  meetings_purpose: string;
  meetings: Meeting[];
  support_extra: string;
  /** Destaque de implantação (ex.: "o treinamento e a configuração assistida da nova empresa médica X"). */
  onboarding: string;
  /** Situação para a linha de Adoção (ex.: "X (nova) em treinamento e parametrização"). */
  onboarding_status: string;
  notes: Note[];
  opportunities_text: string;
  /** Indicadores por coluna, já com eventuais ajustes manuais. */
  indicators: Record<string, ColumnIndicators>;
}

export interface SavedReportSummary {
  id: string;
  competence: string;
  invoice_number: string | null;
  created_at: string;
}

export interface SavedReport {
  id: string;
  competence: string;
  created_at: string;
  data: {
    template: ReportTemplateConfig;
    computed: ReportData;
    inputs: ReportInputs;
  };
}

export interface HospitalOption {
  id: string;
  name: string;
  linked: boolean;
}

export interface ExpertiseOption {
  id: string;
  name: string;
  hospital_id: string;
  hospital_name: string;
}

export const INDICATOR_LABELS: Record<IndicatorKey, string> = {
  doctors: 'Médicos com plantão',
  shifts: 'Plantões publicados',
  hours: 'Horas de plantão publicadas',
  registered: 'Jornadas registradas (check-in e check-out)',
  unregistered: 'Jornadas não registradas (check-in e check-out vazios)',
  partial: 'Jornadas com registro parcial (somente check-in)',
  covered: 'Jornadas cobertas (trocas de plantão)',
};

export const INDICATOR_ORDER: IndicatorKey[] = [
  'doctors',
  'shifts',
  'hours',
  'registered',
  'unregistered',
  'partial',
  'covered',
];
