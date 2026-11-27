import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Settings2 } from 'lucide-react';
import Button from '../../components/Button';
import EnterpriseTabs from '../../components/EnterpriseTabs';
import { EmptyState, ErrorState, Loading } from '../../components/PageState';
import { getEnterprise } from '../../services/master';
import { getReport, getReportTemplate, listReports, refreshReportSignature } from '../../services/reports';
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
import SendSignatureModal from './SendSignatureModal';
import SignatureBadge, { canSend } from './SignatureBadge';
import { Send } from 'lucide-react';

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
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [refreshingId, setRefreshingId] = useState<string | null>(null);
  const [lastGeneratedId, setLastGeneratedId] = useState<string | null>(null);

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
    setLastGeneratedId(null);
    setParams(next === 'gerar' ? {} : { aba: next });
  }

  async function refreshStatus(id: string) {
    setRefreshingId(id);
    try {
      const signature = await refreshReportSignature(enterpriseId, id);
      setReports(list => list.map(r => (r.id === id ? { ...r, signature } : r)));
      setReopen(r => (r && r.id === id ? { ...r, signature } : r));
    } catch (err) {
      toast.error(getErrorMessage(err, 'Não foi possível consultar o status.'));
    } finally {
      setRefreshingId(null);
    }
  }

  async function openReport(id: string) {
    try {
      const report = await getReport(enterpriseId, id);
      setReopen(report);
      setLastGeneratedId(null);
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
        <TemplateForm enterpriseId={enterprise.id} initial={template.config} signature={template.signature}
          onSaved={config => {
            setTemplate(t => ({ ...t!, config, configured: true, updated_at: new Date().toISOString() }));
            setFormKey(k => k + 1);
          }} />
      )}

      {tab === 'historico' && (
        <History reports={reports} refreshingId={refreshingId} onOpen={openReport}
          onSend={setSendingId} onRefresh={refreshStatus} />
      )}

      {tab === 'gerar' && (() => {
        // Relatório em foco: o reaberto do histórico ou o que acabou de ser gerado.
        const focusId = reopen?.id ?? lastGeneratedId;
        const focus = focusId ? reports.find(r => r.id === focusId) : undefined;
        if (!focus) return null;
        return (
          <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-brand-200 bg-brand-50 p-4">
            <div className="flex-1 text-sm">
              <p className="flex items-center gap-2 font-medium text-brand-900">
                Assinatura <SignatureBadge signature={focus.signature} />
              </p>
              <p className="text-brand-800/80">
                {focus.signature.envelope_id
                  ? `Enviado para ${focus.signature.signer_email}.`
                  : `O relatório está salvo. Envie para assinatura pelo ${template.signature.provider === 'docusign' ? 'DocuSign' : 'ClickSign'} da empresa.`}
              </p>
            </div>
            {focus.signature.envelope_id && (
              <Button variant="secondary" onClick={() => refreshStatus(focus.id)} loading={refreshingId === focus.id}>
                Atualizar status
              </Button>
            )}
            {canSend(focus.signature) && (
              <Button onClick={() => setSendingId(focus.id)}>
                <Send className="size-4" /> {focus.signature.envelope_id ? 'Reenviar' : 'Enviar para assinatura'}
              </Button>
            )}
          </div>
        );
      })()}

      {tab === 'gerar' &&
        (!template.configured ? (
          <EmptyState icon={<Settings2 className="size-6" />} title="Configure o modelo primeiro"
            description="Antes de gerar, cadastre a parte fixa do relatório: emissor, contrato, unidade e de quais hospitais e especialidades saem os números."
            action={<Button onClick={() => goTo('modelo')}>Configurar modelo</Button>} />
        ) : (
          <GenerateForm key={`${formKey}-${reopen?.id ?? 'novo'}`} enterpriseId={enterprise.id}
            enterpriseTitle={enterprise.title} template={template.config} reopen={reopen}
            previousInputs={previousInputs}
            onGenerated={id => { setLastGeneratedId(id); loadReports(); }} />
        ))}
      <SendSignatureModal enterpriseId={enterprise.id} reportId={sendingId} signature={template.signature}
        currentTemplate={template.config} onClose={() => setSendingId(null)}
        onSent={(id, signature) => {
          setSendingId(null);
          setReports(list => list.map(r => (r.id === id ? { ...r, signature } : r)));
          setReopen(r => (r && r.id === id ? { ...r, signature } : r));
          toast.success(`Enviado para assinatura: ${signature.signer_email}.`);
        }} />
    </div>
  );
}
