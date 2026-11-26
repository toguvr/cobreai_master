import { FileText } from 'lucide-react';
import { EmptyState } from '../../components/PageState';
import { capitalize, monthName } from '../../report/format';
import type { SavedReportSummary } from '../../report/types';

export default function History({
  reports,
  onOpen,
}: {
  reports: SavedReportSummary[];
  onOpen: (id: string) => void;
}) {
  if (!reports.length) {
    return (
      <EmptyState icon={<FileText className="size-6" />} title="Nenhum relatório gerado"
        description="Cada relatório gerado fica salvo aqui com os números da época, para baixar de novo." />
    );
  }
  return (
    <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
      {reports.map(r => (
        <li key={r.id}>
          <button type="button" onClick={() => onOpen(r.id)}
            className="flex w-full items-center gap-4 px-4 py-3 text-left transition hover:bg-slate-50">
            <FileText className="size-5 text-brand-700" />
            <div className="flex-1">
              <p className="font-medium">
                {capitalize(monthName(r.competence))}/{r.competence.slice(0, 4)}
                {r.invoice_number && <span className="font-normal text-slate-500"> · NFSe {r.invoice_number}</span>}
              </p>
              <p className="text-xs text-slate-500">
                Gerado em {new Date(r.created_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
              </p>
            </div>
            <span className="text-sm font-medium text-brand-700">Abrir</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
