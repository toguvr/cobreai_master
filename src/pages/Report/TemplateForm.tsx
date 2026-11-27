import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ImagePlus, Plus, Search, Trash2 } from 'lucide-react';
import Button from '../../components/Button';
import TextField from '../../components/TextField';
import { FieldLabel, inputClass } from '../../components/Field';
import { Loading } from '../../components/PageState';
import { useToast } from '../../hooks/toast';
import {
  listReportExpertises,
  listReportHospitals,
  saveReportTemplate,
} from '../../services/reports';
import { getErrorMessage } from '../../utils/errors';
import type {
  ExpertiseOption,
  HospitalOption,
  ReportColumnConfig,
  ReportTemplateConfig,
  SignatureConfig,
} from '../../report/types';
import { PROVIDER_LABELS } from '../../report/types';

interface Props {
  enterpriseId: string;
  initial: ReportTemplateConfig;
  signature: SignatureConfig;
  onSaved: (config: ReportTemplateConfig) => void;
}

const MAX_LOGO_BYTES = 700 * 1024;

export default function TemplateForm({ enterpriseId, initial, signature, onSaved }: Props) {
  const toast = useToast();
  const [config, setConfig] = useState<ReportTemplateConfig>(initial);
  const [hospitals, setHospitals] = useState<HospitalOption[] | null>(null);
  const [expertises, setExpertises] = useState<ExpertiseOption[]>([]);
  const [hospitalFilter, setHospitalFilter] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = <K extends keyof ReportTemplateConfig>(key: K, value: ReportTemplateConfig[K]) =>
    setConfig(c => ({ ...c, [key]: value }));

  useEffect(() => {
    listReportHospitals(enterpriseId)
      .then(setHospitals)
      .catch(err => toast.error(getErrorMessage(err, 'Falha ao carregar hospitais.')));
  }, [enterpriseId, toast]);

  const hospitalKey = config.hospital_ids.join(',');
  useEffect(() => {
    if (!hospitalKey) {
      setExpertises([]);
      return;
    }
    listReportExpertises(hospitalKey.split(','))
      .then(setExpertises)
      .catch(err => toast.error(getErrorMessage(err, 'Falha ao carregar especialidades.')));
  }, [hospitalKey, toast]);

  const filteredHospitals = useMemo(() => {
    const term = hospitalFilter.trim().toLowerCase();
    const list = hospitals ?? [];
    const selected = new Set(config.hospital_ids);
    return list.filter(
      h => selected.has(h.id) || !term || h.name.toLowerCase().includes(term),
    );
  }, [hospitals, hospitalFilter, config.hospital_ids]);

  const expertiseById = useMemo(
    () => new Map(expertises.map(e => [e.id, e])),
    [expertises],
  );

  const expertisesByHospital = useMemo(() => {
    const groups = new Map<string, ExpertiseOption[]>();
    expertises.forEach(e => {
      const list = groups.get(e.hospital_name) ?? [];
      list.push(e);
      groups.set(e.hospital_name, list);
    });
    return Array.from(groups.entries());
  }, [expertises]);

  function toggleHospital(id: string) {
    setConfig(c => {
      const has = c.hospital_ids.includes(id);
      const hospital_ids = has ? c.hospital_ids.filter(h => h !== id) : [...c.hospital_ids, id];
      return { ...c, hospital_ids };
    });
  }

  function updateColumn(index: number, patch: Partial<ReportColumnConfig>) {
    setConfig(c => ({
      ...c,
      columns: c.columns.map((col, i) => (i === index ? { ...col, ...patch } : col)),
    }));
  }

  function toggleExpertise(index: number, expertiseId: string) {
    const col = config.columns[index];
    const has = col.expertise_ids.includes(expertiseId);
    updateColumn(index, {
      expertise_ids: has
        ? col.expertise_ids.filter(id => id !== expertiseId)
        : [...col.expertise_ids, expertiseId],
    });
  }

  function handleLogo(file: File | undefined) {
    if (!file) return;
    if (!/^image\/(png|jpeg)$/.test(file.type)) {
      toast.error('Use uma imagem PNG ou JPG.');
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      toast.error('A imagem deve ter no máximo 700 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => set('issuer_logo', String(reader.result));
    reader.readAsDataURL(file);
  }

  // Especialidade usada em mais de uma empresa médica contaria em dobro.
  const duplicated = useMemo(() => {
    const seen = new Map<string, number>();
    config.columns.forEach(c => c.expertise_ids.forEach(id => seen.set(id, (seen.get(id) ?? 0) + 1)));
    return new Set(Array.from(seen.entries()).filter(([, n]) => n > 1).map(([id]) => id));
  }, [config.columns]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!config.issuer_name.trim()) return setError('Informe o nome do emissor.');
    if (config.signer_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(config.signer_email.trim())) {
      return setError('E-mail de quem assina inválido.');
    }
    if (!config.hospital_ids.length) return setError('Escolha ao menos um hospital.');
    if (!config.columns.length) return setError('Adicione ao menos uma empresa médica.');
    const empty = config.columns.find(c => !c.name.trim() || !c.expertise_ids.length);
    if (empty) return setError('Cada empresa médica precisa de nome e de ao menos uma especialidade.');
    if (duplicated.size) return setError('Há especialidades marcadas em mais de uma empresa médica.');

    // Especialidades de hospitais desmarcados não valem mais.
    const valid = new Set(expertises.map(e => e.id));
    const clean: ReportTemplateConfig = {
      ...config,
      columns: config.columns.map(c => ({
        ...c,
        name: c.name.trim(),
        expertise_ids: c.expertise_ids.filter(id => valid.has(id)),
      })),
    };

    setSaving(true);
    try {
      const saved = await saveReportTemplate(enterpriseId, clean);
      setConfig(saved.config);
      toast.success('Modelo do relatório salvo.');
      onSaved(saved.config);
    } catch (err) {
      setError(getErrorMessage(err, 'Não foi possível salvar o modelo.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      <Section
        title="Emissor e contrato"
        description="Dados do cabeçalho que se repetem todo mês."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Emissor (como aparece no texto)" name="issuer_name" placeholder="iMed Health Tech"
            value={config.issuer_name} onChange={e => set('issuer_name', e.target.value)} />
          <div>
            <FieldLabel>Logo do emissor</FieldLabel>
            <div className="flex items-center gap-3">
              {config.issuer_logo ? (
                <img src={config.issuer_logo} alt="Logo" className="h-11 max-w-[140px] rounded border border-slate-200 object-contain p-1" />
              ) : (
                <span className="flex h-11 w-20 items-center justify-center rounded border border-dashed border-slate-300 text-slate-400">
                  <ImagePlus className="size-5" />
                </span>
              )}
              <label className="cursor-pointer text-sm font-medium text-brand-700 hover:underline">
                {config.issuer_logo ? 'Trocar' : 'Enviar imagem'}
                <input type="file" accept="image/png,image/jpeg" className="sr-only"
                  onChange={e => handleLogo(e.target.files?.[0])} />
              </label>
              {config.issuer_logo && (
                <button type="button" onClick={() => set('issuer_logo', null)} className="text-sm text-slate-500 hover:text-red-600">
                  Remover
                </button>
              )}
            </div>
          </div>
          <TextField label="Título" name="title" className="sm:col-span-2"
            value={config.title} onChange={e => set('title', e.target.value)} />
          <TextField label="Objeto do serviço" name="service_object" className="sm:col-span-2"
            value={config.service_object} onChange={e => set('service_object', e.target.value)} />
          <TextField label="Contratante" name="contractor" placeholder="INSTITUTO ACQUA"
            value={config.contractor} onChange={e => set('contractor', e.target.value)} />
          <TextField label="Nome da plataforma" name="platform_name"
            value={config.platform_name} onChange={e => set('platform_name', e.target.value)} />
          <TextField label="Contrato nº" name="contract_number" placeholder="18/2026"
            value={config.contract_number} onChange={e => set('contract_number', e.target.value)} />
          <TextField label="Contrato de gestão nº" name="management_contract_number" placeholder="111/2025"
            value={config.management_contract_number} onChange={e => set('management_contract_number', e.target.value)} />
        </div>
      </Section>

      <Section title="Unidade atendida">
        <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
          <TextField label="Nome da unidade" name="unit_name" placeholder="Hospital Municipal Materno Infantil da Serra"
            value={config.unit_name} onChange={e => set('unit_name', e.target.value)} />
          <TextField label="Sigla" name="unit_acronym" placeholder="HMMIS"
            value={config.unit_acronym} onChange={e => set('unit_acronym', e.target.value)} />
          <TextField label="Nome completo (opcional, entre parênteses)" name="unit_full_name" className="sm:col-span-2"
            placeholder="Hospital Materno Infantil Drª Maria da Glória Merçon Vieira Cardoso"
            value={config.unit_full_name} onChange={e => set('unit_full_name', e.target.value)} />
        </div>
      </Section>

      <Section
        title="Assinatura"
        description={`O relatório vai para assinatura pelo ${PROVIDER_LABELS[signature.provider]} desta empresa${signature.configured ? '' : ' — ainda não configurado no hub (Configurações → Contratos)'}.`}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Nome de quem assina" name="signer_name"
            value={config.signer_name} onChange={e => set('signer_name', e.target.value)} />
          <TextField label="Cargo" name="signer_role" placeholder="Diretor Administrativo - Sócio Administrador"
            value={config.signer_role} onChange={e => set('signer_role', e.target.value)} />
          <TextField label="E-mail de quem assina" name="signer_email" type="email" hint="Recebe o envelope para assinar."
            value={config.signer_email} onChange={e => set('signer_email', e.target.value)} />
          <TextField label="CPF de quem assina" name="signer_document" hint="Opcional. No ClickSign, faz o signatário confirmar o CPF."
            inputMode="numeric" value={config.signer_document} onChange={e => set('signer_document', e.target.value)} />
        </div>
      </Section>

      <Section
        title="De onde saem os números"
        description="Os indicadores são calculados a partir dos plantões destes hospitais. Cada empresa médica é uma coluna do relatório e reúne as especialidades marcadas."
      >
        <FieldLabel>Hospitais</FieldLabel>
        {!hospitals ? (
          <Loading label="Carregando hospitais…" />
        ) : (
          <div className="rounded-lg border border-slate-200">
            <div className="border-b border-slate-100 p-2">
              <label className="relative block">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
                <input type="search" value={hospitalFilter} onChange={e => setHospitalFilter(e.target.value)}
                  placeholder="Filtrar hospitais" aria-label="Filtrar hospitais" className={`${inputClass} pl-9`} />
              </label>
            </div>
            <ul className="max-h-56 divide-y divide-slate-100 overflow-y-auto">
              {filteredHospitals.map(h => (
                <li key={h.id}>
                  <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-slate-50">
                    <input type="checkbox" className="size-4 accent-brand-700"
                      checked={config.hospital_ids.includes(h.id)} onChange={() => toggleHospital(h.id)} />
                    <span className="flex-1">{h.name}</span>
                    {h.linked && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs text-brand-700">vinculado</span>}
                  </label>
                </li>
              ))}
              {filteredHospitals.length === 0 && (
                <li className="px-3 py-6 text-center text-sm text-slate-500">Nenhum hospital encontrado.</li>
              )}
            </ul>
          </div>
        )}

        <div className="mt-6 flex items-center justify-between">
          <FieldLabel>Empresas médicas (colunas)</FieldLabel>
          <Button variant="secondary" disabled={!config.hospital_ids.length}
            onClick={() => set('columns', [...config.columns, { name: '', description: '', expertise_ids: [] }])}>
            <Plus className="size-4" /> Adicionar empresa médica
          </Button>
        </div>

        {!config.hospital_ids.length ? (
          <p className="mt-2 text-sm text-slate-500">Escolha os hospitais para listar as especialidades.</p>
        ) : config.columns.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">Nenhuma empresa médica adicionada.</p>
        ) : (
          <div className="mt-3 space-y-4">
            {config.columns.map((col, index) => (
              <div key={index} className="rounded-xl border border-slate-200 p-4">
                <div className="grid gap-3 sm:grid-cols-[12rem_1fr_auto] sm:items-end">
                  <TextField label="Nome" name={`col-name-${index}`} placeholder="ELEVA"
                    value={col.name} onChange={e => updateColumn(index, { name: e.target.value })} />
                  <TextField label="Áreas (texto)" name={`col-desc-${index}`} placeholder="Neonatologia, Enfermaria Pediátrica e UTIP"
                    value={col.description} onChange={e => updateColumn(index, { description: e.target.value })} />
                  <Button variant="ghost" aria-label={`Remover ${col.name || 'empresa médica'}`}
                    onClick={() => set('columns', config.columns.filter((_, i) => i !== index))}>
                    <Trash2 className="size-4" />
                  </Button>
                </div>
                <p className="mt-3 mb-1.5 text-xs font-medium text-slate-500 uppercase">Especialidades</p>
                <div className="space-y-2">
                  {expertisesByHospital.map(([hospitalName, list]) => (
                    <div key={hospitalName}>
                      {config.hospital_ids.length > 1 && <p className="text-xs text-slate-400">{hospitalName}</p>}
                      <div className="flex flex-wrap gap-1.5">
                        {list.map(e => {
                          const active = col.expertise_ids.includes(e.id);
                          const dup = active && duplicated.has(e.id);
                          return (
                            <button key={e.id} type="button" aria-pressed={active} onClick={() => toggleExpertise(index, e.id)}
                              className={`rounded-full px-2.5 py-1 text-xs ring-1 transition ${
                                dup ? 'bg-red-50 text-red-700 ring-red-300'
                                  : active ? 'bg-brand-700 text-white ring-brand-700'
                                  : 'bg-white text-slate-600 ring-slate-300 hover:ring-brand-400'}`}>
                              {e.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
                {col.expertise_ids.some(id => expertises.length && !expertiseById.has(id)) && (
                  <p className="mt-2 text-xs text-amber-600">Algumas especialidades são de hospitais desmarcados e serão removidas ao salvar.</p>
                )}
              </div>
            ))}
          </div>
        )}
      </Section>

      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <div className="flex justify-end">
        <Button type="submit" loading={saving}>Salvar modelo</Button>
      </div>
    </form>
  );
}

export function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="font-semibold">{title}</h2>
      {description && <p className="mt-0.5 mb-4 text-sm text-slate-500">{description}</p>}
      {!description && <div className="mb-4" />}
      {children}
    </section>
  );
}
