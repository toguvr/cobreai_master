import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Settings2 } from 'lucide-react';
import Button from '../../components/Button';
import EnterpriseTabs from '../../components/EnterpriseTabs';
import { EmptyState, ErrorState, Loading } from '../../components/PageState';
import { getEnterprise } from '../../services/master';
import { getReport, getReportTemplate, listReports } from '../../services/reports';
import { getErrorMessage } from '../../utils/errors';
import { useToast } from '../../hooks/toast';
import type { Enterprise } from '../../types';
import type {
  ReportInputs,
  ReportTemplateResponse,
  SavedReport,
  SavedReportSummary,
} from '../../report/types';
import { EnterpriseMark } from '../Enterprises';
import TemplateForm from './TemplateForm';
import GenerateForm from './GenerateForm';
import History from './History';

type Tab = 'gerar' | 'modelo' | 'historico';
const TABS: { id: Tab; label: string }[] = [
  { id: 'gerar', label: 'Gerar' },
  { id: 'modelo', label: 'Modelo fixo' },
  { id: 'historico', label: 'Histórico' },
];

export default function ReportPage() {
  const { enterpriseId = '' } = useParams();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const tab = (params.get('aba') as Tab) || 'gerar';

  const [enterprise, setEnterprise] = useState<Enterprise | null>(null);
  const [template, setTemplate] = useState<ReportTemplateResponse | null>(null);
  const [reports, setReports] = useState<SavedReportSummary[]>([]);
  const [previousInputs, setPreviousInputs] = useState<Partial<ReportInputs> | undefined>();
  const [reopen, setReopen] = useState<SavedReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);

  const loadReports = useCallback(async () => {
    const list = await listReports(enterpriseId);
    setReports(list);
    // Textos que costumam se repetir vêm do último relatório.
    if (list[0]) {
      const last = await getReport(enterpriseId, list[0].id);
      setPreviousInputs({
        interlocution_text: last.data.inputs.interlocution_text,
        meetings_purpose: last.data.inputs.meetings_purpose,
      });
    }
  }, [enterpriseId]);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [ent, tpl] = await Promise.all([getEnterprise(enterpriseId), getReportTemplate(enterpriseId)]);
      await loadReports();
      setEnterprise(ent);
      setTemplate(tpl);
    } catch (err) {
      setError(getErrorMessage(err, 'Não foi possível carregar o relatório.'));
    }
  }, [enterpriseId, loadReports]);

  useEffect(() => {
    load();
  }, [load]);

  function goTo(next: Tab) {
    setReopen(null);
    setParams(next === 'gerar' ? {} : { aba: next });
  }

  async function openReport(id: string) {
    try {
      const report = await getReport(enterpriseId, id);
      setReopen(report);
      setFormKey(k => k + 1);
      setParams({});
    } catch (err) {
      toast.error(getErrorMessage(err, 'Não foi possível abrir o relatório.'));
    }
  }

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!enterprise || !template) return <Loading />;

  return (
    <div>
      <Link to="/empresas" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft className="size-4" /> Empresas
      </Link>
      <div className="mt-3 flex items-center gap-3">
        <EnterpriseMark enterprise={enterprise} size="lg" />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{enterprise.title}</h1>
          <p className="text-sm text-slate-500">Relatório de fechamento de faturamento</p>
        </div>
      </div>
      <EnterpriseTabs enterpriseId={enterprise.id} />

      <div className="mt-5 mb-6 inline-flex rounded-lg bg-slate-100 p-1" role="tablist">
        {TABS.map(t => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => goTo(t.id)}
            className={`rounded-md px-3.5 py-1.5 text-sm font-medium transition ${
              tab === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>
            {t.label}
            {t.id === 'historico' && reports.length > 0 && <span className="ml-1.5 text-xs text-slate-400">{reports.length}</span>}
          </button>
        ))}
      </div>

      {tab === 'modelo' && (
        <TemplateForm enterpriseId={enterprise.id} initial={template.config}
          onSaved={config => {
            setTemplate({ config, configured: true, updated_at: new Date().toISOString() });
            setFormKey(k => k + 1);
          }} />
      )}

      {tab === 'historico' && <History reports={reports} onOpen={openReport} />}

      {tab === 'gerar' &&
        (!template.configured ? (
          <EmptyState icon={<Settings2 className="size-6" />} title="Configure o modelo primeiro"
            description="Antes de gerar, cadastre a parte fixa do relatório: emissor, contrato, unidade e de quais hospitais e especialidades saem os números."
            action={<Button onClick={() => goTo('modelo')}>Configurar modelo</Button>} />
        ) : (
          <GenerateForm key={`${formKey}-${reopen?.id ?? 'novo'}`} enterpriseId={enterprise.id}
            enterpriseTitle={enterprise.title} template={template.config} reopen={reopen}
            previousInputs={previousInputs} onGenerated={() => loadReports()} />
        ))}
    </div>
  );
}
