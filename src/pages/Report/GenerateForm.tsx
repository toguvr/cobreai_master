import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Eye, Plus, RefreshCw, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import Button from '../../components/Button';
import TextField from '../../components/TextField';
import { FieldLabel, TextArea, inputClass } from '../../components/Field';
import { ErrorState, Loading } from '../../components/PageState';
import { useToast } from '../../hooks/toast';
import { getReportData, saveReport } from '../../services/reports';
import { getErrorMessage } from '../../utils/errors';
import { buildReportModel } from '../../report/model';
import ReportPreview from '../../report/Preview';
import {
  defaultInputs,
  indicatorsFromData,
  suggestNotes,
  suggestOpportunities,
  withUnassignedClause,
} from '../../report/suggestions';
import { monthName, capitalize, int } from '../../report/format';
import {
  INDICATOR_LABELS,
  INDICATOR_ORDER,
  type IndicatorKey,
  type Meeting,
  type ReportData,
  type ReportInputs,
  type ReportTemplateConfig,
  type SavedReport,
} from '../../report/types';
import { Section } from './TemplateForm';

interface Props {
  enterpriseId: string;
  enterpriseTitle: string;
  template: ReportTemplateConfig;
  /** Relatório do histórico para reabrir (usa o snapshot salvo). */
  reopen?: SavedReport | null;
  /** Último relatório gerado, para herdar textos que costumam se repetir. */
  previousInputs?: Partial<ReportInputs>;
  onGenerated: (reportId: string) => void;
}

function lastMonth(): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function slug(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '_').replace(/^_|_$/g, '');
}

export default function GenerateForm({
  enterpriseId,
  enterpriseTitle,
  template: liveTemplate,
  reopen,
  previousInputs,
  onGenerated,
}: Props) {
  const toast = useToast();
  // Ao reabrir, vale o modelo da época — não o atual.
  const template = reopen?.data.template ?? liveTemplate;
  const [competence, setCompetence] = useState(reopen?.competence ?? lastMonth());
  const [data, setData] = useState<ReportData | null>(reopen?.data.computed ?? null);
  const [inputs, setInputs] = useState<ReportInputs | null>(reopen?.data.inputs ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);

  const load = useCallback(
    async (target: string) => {
      setLoading(true);
      setError(null);
      try {
        const computed = await getReportData(enterpriseId, target);
        setData(computed);
        setInputs(defaultInputs(computed, previousInputs));
      } catch (err) {
        setError(getErrorMessage(err, 'Não foi possível calcular os indicadores.'));
      } finally {
        setLoading(false);
      }
    },
    [enterpriseId, previousInputs],
  );

  useEffect(() => {
    if (!reopen) load(competence);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = <K extends keyof ReportInputs>(key: K, value: ReportInputs[K]) =>
    setInputs(i => (i ? { ...i, [key]: value } : i));

  const blocks = useMemo(
    () => (data && inputs ? buildReportModel(template, data, inputs) : []),
    [template, data, inputs],
  );

  if (error) return <ErrorState message={error} onRetry={() => load(competence)} />;
  if (loading || !data || !inputs) return <Loading label="Calculando indicadores…" />;

  const names = data.columns.map(c => c.name);
  const computed = indicatorsFromData(data);
  const edited = names.some(n => INDICATOR_ORDER.some(k => inputs.indicators[n]?.[k] !== computed[n][k]));

  function setIndicator(name: string, key: IndicatorKey, value: string) {
    const num = Number(value.replace(',', '.'));
    setInputs(i =>
      i ? { ...i, indicators: { ...i.indicators, [name]: { ...i.indicators[name], [key]: Number.isFinite(num) ? num : 0 } } } : i,
    );
  }

  function updateMeeting(index: number, patch: Partial<Meeting>) {
    set('meetings', inputs!.meetings.map((m, i) => (i === index ? { ...m, ...patch } : m)));
  }

  function fileBase() {
    return `Relatorio_comercial_-_${slug(template.issuer_name || enterpriseTitle)}_-_${slug(template.unit_acronym || template.unit_name)}_-_${monthName(inputs!.competence).slice(0, 3).toUpperCase()}-${inputs!.competence.slice(0, 4)}`;
  }

  async function handleGenerate() {
    if (!inputs || !data) return;
    if (!inputs.invoice_number.trim()) {
      toast.error('Informe o número da NFSe.');
      return;
    }
    const missingDate = inputs.meetings.some(m => !m.date);
    if (missingDate) {
      toast.error('Preencha a data de todas as reuniões.');
      return;
    }
    setGenerating(true);
    try {
      // O gerador de .docx é pesado: só carrega quando for usado.
      const { renderDocx } = await import('../../report/docx');
      const blob = await renderDocx(blocks);
      // Guarda o que foi gerado antes de baixar: o histórico é o registro.
      if (!reopen) {
        const saved = await saveReport(enterpriseId, inputs.competence, { template, computed: data, inputs });
        onGenerated(saved.id);
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${fileBase()}.docx`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success(reopen ? 'Documento baixado.' : 'Relatório gerado e salvo. Já pode enviar para assinatura.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Não foi possível gerar o documento.'));
    } finally {
      setGenerating(false);
    }
  }

  async function handlePdf() {
    setGeneratingPdf(true);
    try {
      const { renderPdf } = await import('../../report/pdf');
      const blob = await renderPdf(blocks);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${fileBase()}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Não foi possível gerar o PDF.'));
    } finally {
      setGeneratingPdf(false);
    }
  }

  const monthLabel = `${capitalize(monthName(inputs.competence))}/${inputs.competence.slice(0, 4)}`;

  return (
    <div className="space-y-6">
      {reopen && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          Você está vendo um relatório do histórico ({monthLabel}). Os números são os salvos na época; baixar de novo não cria outro registro.
        </p>
      )}

      <Section title="Período e nota fiscal">
        <div className="grid gap-4 sm:grid-cols-[12rem_1fr_12rem_auto] sm:items-end">
          <div>
            <FieldLabel htmlFor="competence">Competência</FieldLabel>
            <input id="competence" type="month" className={inputClass} value={competence} disabled={!!reopen}
              onChange={e => setCompetence(e.target.value)} />
          </div>
          <TextField label="NFSe nº" name="invoice_number" placeholder="039"
            value={inputs.invoice_number} onChange={e => set('invoice_number', e.target.value)} />
          <div>
            <FieldLabel htmlFor="issue_date">Data de emissão</FieldLabel>
            <input id="issue_date" type="date" className={inputClass} value={inputs.issue_date}
              onChange={e => set('issue_date', e.target.value)} />
          </div>
          {!reopen && (
            <Button variant="secondary" onClick={() => load(competence)} disabled={!competence}>
              <RefreshCw className="size-4" /> {competence === inputs.competence ? 'Recalcular' : 'Calcular'}
            </Button>
          )}
        </div>
        {competence !== inputs.competence && (
          <p className="mt-2 text-sm text-amber-700">
            A competência mudou. Clique em Calcular para atualizar os indicadores; os campos preenchidos abaixo serão refeitos.
          </p>
        )}
      </Section>

      <Section title="1. Objeto executado" description="O primeiro e o último parágrafo são fixos. Este é o que costuma mudar.">
        <TextArea id="interlocution" label="Foco das atividades no mês" rows={4}
          value={inputs.interlocution_text} onChange={e => set('interlocution_text', e.target.value)} />
      </Section>

      <Section title="2.1 Reuniões e suporte">
        <TextArea id="purpose" label="Objetivo das reuniões" hint="(continua “foram realizadas N reuniões, …”)" rows={2}
          value={inputs.meetings_purpose} onChange={e => set('meetings_purpose', e.target.value)} />

        <div className="mt-4 flex items-center justify-between">
          <FieldLabel>Reuniões do mês ({inputs.meetings.length})</FieldLabel>
          <Button variant="secondary" onClick={() =>
            set('meetings', [...inputs.meetings, { date: `${inputs.competence}-01`, mode: 'online', description: '' }])}>
            <Plus className="size-4" /> Reunião
          </Button>
        </div>
        {inputs.meetings.length === 0 ? (
          <p className="text-sm text-slate-500">Nenhuma reunião. O texto dirá que não houve reuniões no período.</p>
        ) : (
          <ul className="space-y-2">
            {inputs.meetings.map((m, i) => (
              <li key={i} className="grid gap-2 rounded-lg border border-slate-200 p-2 sm:grid-cols-[9.5rem_8.5rem_1fr_auto]">
                <input type="date" aria-label="Data" className={inputClass} value={m.date}
                  min={`${inputs.competence}-01`} max={data.period.end}
                  onChange={e => updateMeeting(i, { date: e.target.value })} />
                <select aria-label="Modalidade" className={inputClass} value={m.mode}
                  onChange={e => updateMeeting(i, { mode: e.target.value as Meeting['mode'] })}>
                  <option value="online">On-line</option>
                  <option value="presencial">Presencial</option>
                </select>
                <input aria-label="Descrição" className={inputClass} value={m.description}
                  placeholder="com o time administrativo do HMMIS, para… (opcional)"
                  onChange={e => updateMeeting(i, { description: e.target.value })} />
                <Button variant="ghost" aria-label="Remover reunião"
                  onClick={() => set('meetings', inputs.meetings.filter((_, j) => j !== i))}>
                  <Trash2 className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-1 text-xs text-slate-500">Reuniões com descrição viram tópicos no texto; a contagem e as datas entram nos KPIs.</p>

        <TextArea id="support_extra" className="mt-4" label="Complemento do suporte" hint="(opcional)" rows={2}
          placeholder="Para a LIVEMED, encontra-se em tratativa o alinhamento de um treinamento on-line…"
          value={inputs.support_extra} onChange={e => set('support_extra', e.target.value)} />
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <TextArea id="onboarding" label="Destaque de implantação" hint="(opcional)" rows={2}
            placeholder="o treinamento e a configuração assistida da nova empresa médica LIVEMED"
            value={inputs.onboarding} onChange={e => set('onboarding', e.target.value)} />
          <TextArea id="onboarding_status" label="Situação na linha “Adoção”" hint="(opcional)" rows={2}
            placeholder="LIVEMED (nova) em treinamento e parametrização"
            value={inputs.onboarding_status} onChange={e => set('onboarding_status', e.target.value)} />
        </div>
      </Section>

      <Section title="2.2 Indicadores por empresa médica"
        description={`Calculados a partir dos plantões de ${monthLabel}. Ajuste só se precisar corrigir algo; o total é recalculado.`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500 uppercase">
                <th className="py-2 pr-3 font-medium">Indicador</th>
                {names.map(n => <th key={n} className="px-2 py-2 text-center font-medium">{n}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {INDICATOR_ORDER.map(key => (
                <tr key={key}>
                  <td className="py-1.5 pr-3 text-slate-700">{INDICATOR_LABELS[key]}</td>
                  {names.map(n => {
                    const changed = inputs.indicators[n][key] !== computed[n][key];
                    return (
                      <td key={n} className="px-2 py-1.5">
                        <input inputMode="decimal" aria-label={`${INDICATOR_LABELS[key]} — ${n}`}
                          value={String(inputs.indicators[n][key])}
                          onChange={e => setIndicator(n, key, e.target.value)}
                          title={changed ? `Calculado: ${int(computed[n][key])}` : undefined}
                          className={`w-full rounded-md border px-2 py-1 text-center text-sm outline-none focus:ring-2 focus:ring-brand-100 ${
                            changed ? 'border-amber-400 bg-amber-50' : 'border-slate-200'}`} />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {edited && (
          <div className="mt-3 flex items-center justify-between rounded-lg bg-amber-50 p-2.5 text-sm text-amber-800">
            Há valores alterados manualmente (em amarelo).
            <Button variant="ghost" onClick={() => set('indicators', computed)}>
              <RotateCcw className="size-4" /> Voltar ao calculado
            </Button>
          </div>
        )}
      </Section>

      <Section title="Apontamentos" description="Viram as notas numeradas abaixo da tabela, com o número na célula correspondente. Sugeridos a partir dos dados; revise o texto.">
        <div className="space-y-3">
          {inputs.notes.map((note, i) => (
            <div key={i} className="rounded-lg border border-slate-200 p-3">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-brand-800">{i + 1}.</span>
                <select aria-label="Empresa" className={`${inputClass.replace('block w-full', 'max-w-full')} w-auto py-1`} value={note.column}
                  onChange={e => set('notes', inputs.notes.map((n, j) => (j === i ? { ...n, column: e.target.value } : n)))}>
                  {names.map(n => <option key={n}>{n}</option>)}
                </select>
                <select aria-label="Indicador" className={`${inputClass.replace('block w-full', 'max-w-full')} w-auto py-1`} value={note.indicator}
                  onChange={e => set('notes', inputs.notes.map((n, j) => (j === i ? { ...n, indicator: e.target.value as IndicatorKey } : n)))}>
                  {INDICATOR_ORDER.map(k => <option key={k} value={k}>{INDICATOR_LABELS[k]}</option>)}
                </select>
                <Button variant="ghost" className="ml-auto" aria-label="Remover apontamento"
                  onClick={() => set('notes', inputs.notes.filter((_, j) => j !== i))}>
                  <Trash2 className="size-4" />
                </Button>
              </div>
              <textarea aria-label={`Texto do apontamento ${i + 1}`} rows={3} className={`${inputClass} resize-y`} value={note.text}
                onChange={e => set('notes', inputs.notes.map((n, j) => (j === i ? { ...n, text: e.target.value } : n)))} />
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() =>
            set('notes', [...inputs.notes, { column: names[0], indicator: 'doctors', text: '' }])}>
            <Plus className="size-4" /> Apontamento
          </Button>
          <Button variant="ghost" onClick={() => set('notes', suggestNotes(data))}>
            <Sparkles className="size-4" /> Refazer sugestões
          </Button>
        </div>
      </Section>

      <Section title="3. Oportunidades identificadas">
        <TextArea id="opportunities" label="Parágrafo de oportunidades" hint="(deixe vazio para omitir)" rows={3}
          value={inputs.opportunities_text} onChange={e => set('opportunities_text', e.target.value)} />
        <Button variant="ghost" className="mt-2" onClick={() =>
          set('opportunities_text', withUnassignedClause(suggestOpportunities(inputs.indicators, names), data))}>
          <Sparkles className="size-4" /> Refazer sugestão
        </Button>
      </Section>

      <div className="sticky bottom-0 -mx-4 flex flex-wrap justify-end gap-2 border-t border-slate-200 bg-slate-50/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
        <Button variant="secondary" onClick={() => setPreview(p => !p)}>
          <Eye className="size-4" /> {preview ? 'Ocultar prévia' : 'Pré-visualizar'}
        </Button>
        <Button variant="secondary" onClick={handlePdf} loading={generatingPdf} disabled={competence !== inputs.competence}>
          <Download className="size-4" /> PDF
        </Button>
        <Button onClick={handleGenerate} loading={generating} disabled={competence !== inputs.competence}>
          <Download className="size-4" /> {reopen ? 'Baixar .docx' : 'Gerar relatório (.docx)'}
        </Button>
      </div>

      {preview && (
        <div className="rounded-xl bg-slate-200/60 p-3 sm:p-6">
          <ReportPreview blocks={blocks} />
        </div>
      )}
    </div>
  );
}
