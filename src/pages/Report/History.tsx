import { FileText, RefreshCw, Send } from 'lucide-react';
import Button from '../../components/Button';
import { EmptyState } from '../../components/PageState';
import { capitalize, monthName } from '../../report/format';
import { PROVIDER_LABELS, type SavedReportSummary } from '../../report/types';
import SignatureBadge, { canSend } from './SignatureBadge';

interface Props {
  reports: SavedReportSummary[];
  refreshingId: string | null;
  onOpen: (id: string) => void;
  onSend: (id: string) => void;
  onRefresh: (id: string) => void;
}

const fmt = (d: string) => new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

export default function History({ reports, refreshingId, onOpen, onSend, onRefresh }: Props) {
  if (!reports.length) {
    return (
      <EmptyState icon={<FileText className="size-6" />} title="Nenhum relatório gerado"
        description="Cada relatório gerado fica salvo aqui com os números da época, para baixar de novo e enviar para assinatura." />
    );
  }
  return (
    <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
      {reports.map(r => {
        const sig = r.signature;
        return (
          <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
            <FileText className="size-5 shrink-0 text-brand-700" />
            <button type="button" onClick={() => onOpen(r.id)} className="min-w-0 flex-1 text-left">
              <p className="flex flex-wrap items-center gap-2 font-medium">
                {capitalize(monthName(r.competence))}/{r.competence.slice(0, 4)}
                {r.invoice_number && <span className="font-normal text-slate-500">· NFSe {r.invoice_number}</span>}
                <SignatureBadge signature={sig} />
              </p>
              <p className="text-xs text-slate-500">
                Gerado em {fmt(r.created_at)}
                {sig.sent_at && sig.provider && ` · enviado pelo ${PROVIDER_LABELS[sig.provider]} em ${fmt(sig.sent_at)} para ${sig.signer_email}`}
              </p>
            </button>
            <div className="flex gap-2">
              {sig.envelope_id && (
                <Button variant="ghost" onClick={() => onRefresh(r.id)} loading={refreshingId === r.id} title="Consultar status no provedor">
                  <RefreshCw className="size-4" /> <span className="hidden sm:inline">Atualizar status</span>
                </Button>
              )}
              {canSend(sig) && (
                <Button variant="secondary" onClick={() => onSend(r.id)}>
                  <Send className="size-4" /> {sig.envelope_id ? 'Reenviar' : 'Enviar para assinatura'}
                </Button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
