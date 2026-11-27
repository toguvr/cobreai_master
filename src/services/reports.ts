import api from './api';
import type {
  ExpertiseOption,
  HospitalOption,
  ReportData,
  ReportSignature,
  ReportTemplateConfig,
  ReportTemplateResponse,
  SavedReport,
  SavedReportSummary,
} from '../report/types';

const base = (id: string) => `master/enterprises/${id}`;

export async function getReportTemplate(enterpriseId: string) {
  const { data } = await api.get<ReportTemplateResponse>(`${base(enterpriseId)}/report-template`);
  return data;
}

export async function saveReportTemplate(enterpriseId: string, config: ReportTemplateConfig) {
  const { data } = await api.put<ReportTemplateResponse>(`${base(enterpriseId)}/report-template`, config);
  return data;
}

export async function listReportHospitals(enterpriseId: string) {
  const { data } = await api.get<HospitalOption[]>(`${base(enterpriseId)}/report-sources/hospitals`);
  return data;
}

export async function listReportExpertises(hospitalIds: string[]) {
  const { data } = await api.get<ExpertiseOption[]>('master/report-sources/expertises', {
    params: { hospital_ids: hospitalIds.join(',') },
  });
  return data;
}

export async function getReportData(enterpriseId: string, competence: string) {
  const { data } = await api.get<ReportData>(`${base(enterpriseId)}/report-data`, {
    params: { competence },
  });
  return data;
}

export async function listReports(enterpriseId: string) {
  const { data } = await api.get<SavedReportSummary[]>(`${base(enterpriseId)}/reports`);
  return data;
}

export async function getReport(enterpriseId: string, reportId: string) {
  const { data } = await api.get<SavedReport>(`${base(enterpriseId)}/reports/${reportId}`);
  return data;
}

export async function saveReport(
  enterpriseId: string,
  competence: string,
  data: SavedReport['data'],
) {
  const { data: res } = await api.post<{ id: string }>(`${base(enterpriseId)}/reports`, { competence, data });
  return res;
}

export async function sendReportForSignature(
  enterpriseId: string,
  reportId: string,
  pdfBase64: string,
  filename: string,
) {
  const { data } = await api.post<ReportSignature>(
    `${base(enterpriseId)}/reports/${reportId}/signature`,
    { pdf_base64: pdfBase64, filename },
  );
  return data;
}

export async function refreshReportSignature(enterpriseId: string, reportId: string) {
  const { data } = await api.post<ReportSignature>(
    `${base(enterpriseId)}/reports/${reportId}/signature/refresh`,
  );
  return data;
}
