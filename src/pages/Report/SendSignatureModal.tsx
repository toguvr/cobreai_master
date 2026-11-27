import { useEffect, useState } from 'react';
import { FileUp, Send } from 'lucide-react';
import Modal from '../../components/Modal';
import Button from '../../components/Button';
import { Loading } from '../../components/PageState';
import { getReport, sendReportForSignature } from '../../services/reports';
import { getErrorMessage } from '../../utils/errors';
import { buildReportModel } from '../../report/model';
import { capitalize, monthName } from '../../report/format';
import {
  PROVIDER_LABELS,
  type ReportSignature,
  type ReportTemplateConfig,
  type SavedReport,
  type SignatureConfig,
} from '../../report/types';

interface Props {
  enterpriseId: string;
  reportId: string | null;
  signature: SignatureConfig;
  /** Modelo atual: e-mail de quem assina para relatórios antigos. */
  currentTemplate: ReportTemplateConfig;
  onClose: () => void;
  onSent: (reportId: string, signature: ReportSignature) => void;
}

const MAX_BYTES = 7 * 1024 * 1024;

export default function SendSignatureModal({ enterpriseId, reportId, signature, currentTemplate, onClose, onSent }: Props) {
  const [report, setReport] = useState<SavedReport | null>(null);
  const [source, setSource] = useState<'generated' | 'upload'>('generated');
  const [file, setFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!reportId) return;
    setReport(null);
    setSource('generated');
    setFile(null);
    setError(null);
    getReport(enterpriseId, reportId)
      .then(setReport)
      .catch(err => setError(getErrorMessage(err, 'Não foi possível carregar o relatório.')));
  }, [enterpriseId, reportId]);

  const tpl = report?.data.template;
  const signerName = tpl?.signer_name || currentTemplate.signer_name;
  const signerEmail = tpl?.signer_email || currentTemplate.signer_email;
  const missingSigner = !signerName || !signerEmail;
  const providerLabel = PROVIDER_LABELS[signature.provider];
  const blocked = !signature.configured || missingSigner;

  function pickFile(f: File | undefined) {
    setError(null);
    if (!f) return setFile(null);
    if (f.type !== 'application/pdf' && !f.name.toLowerCase().endsWith('.pdf')) {
      setFile(null);
      return setError('Escolha um arquivo PDF. Se editou o .docx, exporte em PDF no Word (Arquivo → Exportar).');
    }
    if (f.size > MAX_BYTES) {
      setFile(null);
      return setError('O PDF deve ter no máximo 7 MB.');
    }
    setFile(f);
  }

  async function handleSend() {
    if (!report || !reportId) return;
    setSending(true);
    setError(null);
    try {
      const { renderPdf, blobToBase64 } = await import('../../report/pdf');
      let blob: Blob;
      let filename: string;
      const month = `${capitalize(monthName(report.competence))}_${report.competence.slice(0, 4)}`;
      if (source === 'upload') {
        if (!file) throw new Error('Escolha o PDF.');
        blob = file;
        filename = file.name;
      } else {
        const blocks = buildReportModel(report.data.template, report.data.computed, report.data.inputs);
        blob = await renderPdf(blocks);
        filename = `Relatorio_fechamento_${report.data.template.unit_acronym || 'unidade'}_${month}.pdf`;
      }
      const base64 = await blobToBase64(blob);
      const result = await sendReportForSignature(enterpriseId, reportId, base64, filename);
      onSent(reportId, result);
    } catch (err) {
      setError(err instanceof Error && !('isAxiosError' in err) ? err.message : getErrorMessage(err, 'Não foi possível enviar.'));
    } finally {
      setSending(false);
    }
  }

  const title = report ? `${capitalize(monthName(report.competence))}/${report.competence.slice(0, 4)}` : '';

  return (
    <Modal open={!!reportId} onClose={() => !sending && onClose()} title="Enviar para assinatura"
      description={report ? `Relatório de ${title}${report.data.inputs.invoice_number ? ` · NFSe ${report.data.inputs.invoice_number}` : ''}` : undefined}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={sending}>Cancelar</Button>
          <Button onClick={handleSend} loading={sending}
            disabled={!report || blocked || (source === 'upload' && !file)}>
            <Send className="size-4" /> Enviar pelo {providerLabel}
          </Button>
        </>
      }>
      {!report && !error ? (
        <Loading />
      ) : (
        <div className="space-y-4 text-sm">
          <dl className="grid grid-cols-[7rem_1fr] gap-y-1.5 rounded-lg bg-slate-50 p-3">
            <dt className="text-slate-500">Provedor</dt>
            <dd className="font-medium">
              {providerLabel}
              {!signature.configured && <span className="ml-1 font-normal text-red-600">— não configurado</span>}
            </dd>
            <dt className="text-slate-500">Quem assina</dt>
            <dd>{signerName || <span className="text-red-600">sem nome</span>}</dd>
            <dt className="text-slate-500">E-mail</dt>
            <dd className="break-all">{signerEmail || <span className="text-red-600">sem e-mail</span>}</dd>
          </dl>

          {!signature.configured && (
            <p className="rounded-lg bg-red-50 p-3 text-red-700">
              Esta empresa ainda não tem o {providerLabel} configurado. Configure no hub, em Configurações → Contratos, e tente de novo.
            </p>
          )}
          {signature.configured && missingSigner && (
            <p className="rounded-lg bg-red-50 p-3 text-red-700">
              Falta o nome ou o e-mail de quem assina. Preencha na aba Modelo fixo.
            </p>
          )}

          <fieldset className="space-y-2">
            <legend className="mb-1 font-medium text-slate-700">Qual arquivo enviar</legend>
            <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-200 p-3 has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50">
              <input type="radio" name="source" className="mt-0.5 accent-brand-700" checked={source === 'generated'}
                onChange={() => setSource('generated')} />
              <span>
                <span className="font-medium">PDF do relatório gerado</span>
                <span className="block text-slate-500">Gerado agora a partir do que foi salvo, igual ao .docx baixado.</span>
              </span>
            </label>
            <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-200 p-3 has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50">
              <input type="radio" name="source" className="mt-0.5 accent-brand-700" checked={source === 'upload'}
                onChange={() => setSource('upload')} />
              <span className="flex-1">
                <span className="font-medium">Outro PDF</span>
                <span className="block text-slate-500">Por exemplo, o .docx editado no Word e exportado em PDF.</span>
                {source === 'upload' && (
                  <span className="mt-2 flex items-center gap-2">
                    <span className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 font-medium text-brand-700 ring-1 ring-slate-300 hover:bg-slate-50">
                      <FileUp className="size-4" /> {file ? 'Trocar arquivo' : 'Escolher PDF'}
                      <input type="file" accept="application/pdf,.pdf" className="sr-only" onChange={e => pickFile(e.target.files?.[0])} />
                    </span>
                    {file && <span className="truncate text-slate-600">{file.name}</span>}
                  </span>
                )}
              </span>
            </label>
          </fieldset>

          {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{error}</p>}
        </div>
      )}
    </Modal>
  );
}
