import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, ChevronRight, Plus, Search, Users } from 'lucide-react';
import Button from '../../components/Button';
import { EmptyState, ErrorState, Loading } from '../../components/PageState';
import { listEnterprises } from '../../services/master';
import { getErrorMessage } from '../../utils/errors';
import { useToast } from '../../hooks/toast';
import type { Enterprise } from '../../types';
import CreateEnterpriseModal from './CreateEnterpriseModal';

export default function Enterprises() {
  const navigate = useNavigate();
  const toast = useToast();
  const [enterprises, setEnterprises] = useState<Enterprise[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      setEnterprises(await listEnterprises());
    } catch (err) {
      setError(getErrorMessage(err, 'Não foi possível carregar as empresas.'));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!enterprises) return [];
    const term = filter.trim().toLowerCase();
    if (!term) return enterprises;
    return enterprises.filter(e => e.title.toLowerCase().includes(term));
  }, [enterprises, filter]);

  function handleCreated(enterprise: Enterprise) {
    setCreating(false);
    toast.success(`Empresa "${enterprise.title}" criada.`);
    navigate(`/empresas/${enterprise.id}`);
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Empresas</h1>
          <p className="mt-1 text-sm text-slate-500">
            {enterprises
              ? `${enterprises.length} ${enterprises.length === 1 ? 'empresa cadastrada' : 'empresas cadastradas'}`
              : 'Empresas do Cobreai e seus usuários.'}
          </p>
        </div>
        <Button onClick={() => setCreating(true)}>
          <Plus className="size-4" />
          Nova empresa
        </Button>
      </div>

      <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {enterprises && enterprises.length > 0 && (
          <div className="border-b border-slate-100 p-3">
            <label className="relative block">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={filter}
                onChange={e => setFilter(e.target.value)}
                placeholder="Filtrar por nome"
                aria-label="Filtrar empresas por nome"
                className="w-full rounded-lg border border-slate-200 py-2 pr-3 pl-9 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
              />
            </label>
          </div>
        )}

        {error ? (
          <ErrorState message={error} onRetry={load} />
        ) : !enterprises ? (
          <Loading />
        ) : enterprises.length === 0 ? (
          <EmptyState
            icon={<Building2 className="size-6" />}
            title="Nenhuma empresa ainda"
            description="Crie a primeira empresa para começar a vincular usuários."
            action={
              <Button onClick={() => setCreating(true)}>
                <Plus className="size-4" />
                Nova empresa
              </Button>
            }
          />
        ) : filtered.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">
            Nenhuma empresa encontrada para “{filter}”.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filtered.map(enterprise => (
              <li key={enterprise.id}>
                <Link
                  to={`/empresas/${enterprise.id}`}
                  className="flex items-center gap-4 px-4 py-3 transition hover:bg-slate-50"
                >
                  <EnterpriseMark enterprise={enterprise} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{enterprise.title}</p>
                    <p className="text-xs text-slate-500">
                      Criada em{' '}
                      {new Date(enterprise.created_at).toLocaleDateString(
                        'pt-BR',
                      )}
                    </p>
                  </div>
                  <span className="flex items-center gap-1.5 text-sm text-slate-500">
                    <Users className="size-4" />
                    {enterprise.members_count ?? 0}
                  </span>
                  <ChevronRight className="size-4 text-slate-300" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <CreateEnterpriseModal
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={handleCreated}
      />
    </div>
  );
}

export function EnterpriseMark({
  enterprise,
  size = 'md',
}: {
  enterprise: Enterprise;
  size?: 'md' | 'lg';
}) {
  const box = size === 'lg' ? 'size-12 text-lg' : 'size-10 text-sm';
  if (enterprise.logo_url) {
    return (
      <img
        src={enterprise.logo_url}
        alt=""
        className={`${box} shrink-0 rounded-lg border border-slate-200 object-contain`}
      />
    );
  }
  return (
    <span
      className={`${box} inline-flex shrink-0 items-center justify-center rounded-lg font-semibold text-white`}
      style={{ backgroundColor: enterprise.primary_color ?? '#195460' }}
      aria-hidden
    >
      {enterprise.title.charAt(0).toUpperCase()}
    </span>
  );
}
