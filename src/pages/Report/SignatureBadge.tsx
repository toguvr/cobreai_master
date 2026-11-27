import type { ReportSignature, SignatureStatus } from '../../report/types';
import { PROVIDER_LABELS } from '../../report/types';

const STYLES: Record<SignatureStatus, { label: string; cls: string }> = {
  sent: { label: 'Aguardando assinatura', cls: 'bg-amber-50 text-amber-800 ring-amber-200' },
  signed: { label: 'Assinado', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  declined: { label: 'Recusado', cls: 'bg-red-50 text-red-700 ring-red-200' },
  canceled: { label: 'Cancelado', cls: 'bg-slate-100 text-slate-600 ring-slate-200' },
  draft: { label: 'Rascunho no provedor', cls: 'bg-slate-100 text-slate-600 ring-slate-200' },
  unknown: { label: 'Status desconhecido', cls: 'bg-slate-100 text-slate-600 ring-slate-200' },
};

export function canSend(signature: ReportSignature) {
  return !signature.envelope_id || ['canceled', 'declined', 'draft'].includes(signature.status ?? '');
}

export default function SignatureBadge({ signature }: { signature: ReportSignature }) {
  if (!signature.envelope_id || !signature.status) {
    return <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500 ring-1 ring-slate-200">Não enviado</span>;
  }
  const s = STYLES[signature.status] ?? STYLES.unknown;
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs ring-1 ${s.cls}`}
      title={signature.provider ? `${PROVIDER_LABELS[signature.provider]} · ${signature.raw_status ?? ''}` : undefined}>
      {s.label}
    </span>
  );
}
