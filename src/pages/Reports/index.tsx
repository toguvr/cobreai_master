import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, ChevronRight } from 'lucide-react';
import { EmptyState, ErrorState, Loading } from '../../components/PageState';
import { listEnterprises } from '../../services/master';
import { getErrorMessage } from '../../utils/errors';
import type { Enterprise } from '../../types';
import { EnterpriseMark } from '../Enterprises';

/** Atalho: escolher a empresa e ir direto ao relatório de fechamento. */
export default function Reports() {
  const [enterprises, setEnterprises] = useState<Enterprise[] | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Relatórios de fechamento</h1>
      <p className="mt-1 text-sm text-slate-500">
        O relatório é por empresa. Escolha a empresa para configurar o modelo ou gerar o mês.
      </p>
      <div className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {error ? (
          <ErrorState message={error} onRetry={load} />
        ) : !enterprises ? (
          <Loading />
        ) : enterprises.length === 0 ? (
          <EmptyState icon={<Building2 className="size-6" />} title="Nenhuma empresa cadastrada" />
        ) : (
          <ul className="divide-y divide-slate-100">
            {enterprises.map(e => (
              <li key={e.id}>
                <Link to={`/empresas/${e.id}/relatorio`}
                  className="flex items-center gap-4 px-4 py-3 transition hover:bg-slate-50">
                  <EnterpriseMark enterprise={e} />
                  <span className="flex-1 font-medium">{e.title}</span>
                  <ChevronRight className="size-4 text-slate-300" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
