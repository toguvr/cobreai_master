import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Hospital, Link2, Plus, Unlink } from 'lucide-react';
import Button from '../../components/Button';
import Modal from '../../components/Modal';
import EnterpriseTabs from '../../components/EnterpriseTabs';
import { EmptyState, ErrorState, Loading } from '../../components/PageState';
import { getEnterprise } from '../../services/master';
import { listEnterpriseHospitals, unlinkHospital } from '../../services/hospitals';
import { useToast } from '../../hooks/toast';
import { getErrorMessage, getErrorStatus } from '../../utils/errors';
import type { Enterprise, MasterHospital } from '../../types';
import { EnterpriseMark } from '../Enterprises';
import LinkHospitalModal from './LinkHospitalModal';
import NewHospitalModal from './NewHospitalModal';

export default function EnterpriseHospitals() {
  const { enterpriseId = '' } = useParams();
  const toast = useToast();
  const [enterprise, setEnterprise] = useState<Enterprise | null>(null);
  const [hospitals, setHospitals] = useState<MasterHospital[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [linking, setLinking] = useState(false);
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState<MasterHospital | null>(null);
  const [removeLoading, setRemoveLoading] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [ent, list] = await Promise.all([getEnterprise(enterpriseId), listEnterpriseHospitals(enterpriseId)]);
      setEnterprise(ent);
      setHospitals(list);
    } catch (err) {
      const status = getErrorStatus(err);
      if (status === 404 || status === 400) setNotFound(true);
      else setError(getErrorMessage(err, 'Não foi possível carregar os hospitais.'));
    }
  }, [enterpriseId]);

  useEffect(() => {
    load();
  }, [load]);

  const linkedIds = useMemo(() => new Set((hospitals ?? []).map(h => h.id)), [hospitals]);

  function addToList(hospital: MasterHospital) {
    setHospitals(current =>
      [...(current ?? []).filter(h => h.id !== hospital.id), hospital].sort((a, b) => a.name.localeCompare(b.name)),
    );
  }

  async function confirmRemove() {
    if (!removing) return;
    setRemoveLoading(true);
    try {
      await unlinkHospital(enterpriseId, removing.id);
      setHospitals(current => (current ?? []).filter(h => h.id !== removing.id));
      toast.success(`${removing.name} desvinculado.`);
      setRemoving(null);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Não foi possível desvincular.'));
    } finally {
      setRemoveLoading(false);
    }
  }

  if (notFound) {
    return (
      <EmptyState icon={<Hospital className="size-6" />} title="Empresa não encontrada"
        action={<Link to="/empresas" className="text-sm font-medium text-brand-700 hover:underline">Voltar para empresas</Link>} />
    );
  }
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!enterprise || !hospitals) return <Loading />;

  const actions = (
    <div className="flex flex-wrap gap-2">
      <Button variant="secondary" onClick={() => setLinking(true)}>
        <Link2 className="size-4" /> Vincular existente
      </Button>
      <Button onClick={() => setCreating(true)}>
        <Plus className="size-4" /> Novo hospital
      </Button>
    </div>
  );

  return (
    <div>
      <Link to="/empresas" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft className="size-4" /> Empresas
      </Link>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <EnterpriseMark enterprise={enterprise} size="lg" />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{enterprise.title}</h1>
            <p className="text-sm text-slate-500">
              {hospitals.length} {hospitals.length === 1 ? 'hospital vinculado' : 'hospitais vinculados'}
            </p>
          </div>
        </div>
        {hospitals.length > 0 && actions}
      </div>
      <EnterpriseTabs enterpriseId={enterprise.id} />

      <section className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {hospitals.length === 0 ? (
          <EmptyState icon={<Hospital className="size-6" />} title="Nenhum hospital vinculado"
            description="Vincule hospitais que já existem no Cobreai ou cadastre um novo para esta empresa."
            action={actions} />
        ) : (
          <ul className="divide-y divide-slate-100">
            {hospitals.map(h => (
              <li key={h.id} className="flex items-center gap-3 px-4 py-3">
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                  <Hospital className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{h.name}</p>
                  <p className="text-xs text-slate-500">
                    {[h.cidade, h.uf].filter(Boolean).join(' - ') || 'Sem endereço'}
                    {h.linked_at && ` · vinculado em ${new Date(h.linked_at).toLocaleDateString('pt-BR')}`}
                  </p>
                </div>
                <button type="button" onClick={() => setRemoving(h)}
                  className="rounded-md p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                  title="Desvincular da empresa" aria-label={`Desvincular ${h.name}`}>
                  <Unlink className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <LinkHospitalModal open={linking} enterpriseId={enterprise.id} enterpriseTitle={enterprise.title}
        linkedIds={linkedIds} onClose={() => setLinking(false)}
        onLinked={h => { setLinking(false); addToList(h); toast.success(`${h.name} vinculado a ${enterprise.title}.`); }} />

      <NewHospitalModal open={creating} enterpriseId={enterprise.id} enterpriseTitle={enterprise.title}
        onClose={() => setCreating(false)}
        onCreated={h => { setCreating(false); addToList(h); toast.success(`${h.name} criado e vinculado a ${enterprise.title}.`); }} />

      <Modal open={!!removing} onClose={() => !removeLoading && setRemoving(null)} title="Desvincular hospital"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRemoving(null)} disabled={removeLoading}>Cancelar</Button>
            <Button variant="danger" onClick={confirmRemove} loading={removeLoading}>Desvincular</Button>
          </>
        }>
        <p className="text-sm text-slate-600">
          Desvincular <strong>{removing?.name}</strong> de <strong>{enterprise.title}</strong>? A empresa deixa de ver
          este hospital no hub. O hospital, as escalas e os plantões continuam no Cobreai.
        </p>
      </Modal>
    </div>
  );
}
