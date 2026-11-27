import { useEffect, useState } from 'react';
import { Check, Loader2, Search } from 'lucide-react';
import Modal from '../../components/Modal';
import Button from '../../components/Button';
import { linkHospital, searchHospitals } from '../../services/hospitals';
import { getErrorMessage } from '../../utils/errors';
import type { MasterHospital } from '../../types';

interface Props {
  open: boolean;
  enterpriseId: string;
  enterpriseTitle: string;
  linkedIds: Set<string>;
  onClose: () => void;
  onLinked: (hospital: MasterHospital) => void;
}

const MIN_CHARS = 2;

export default function LinkHospitalModal({ open, enterpriseId, enterpriseTitle, linkedIds, onClose, onLinked }: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<MasterHospital[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<MasterHospital | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const term = query.trim();
    if (term.length < MIN_CHARS) {
      setResults(null);
      setSearching(false);
      return;
    }
    setSearching(true);
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const list = await searchHospitals(term);
        if (active) setResults(list);
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Falha na busca.'));
      } finally {
        if (active) setSearching(false);
      }
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  function close() {
    if (saving) return;
    setQuery('');
    setResults(null);
    setSelected(null);
    setError(null);
    onClose();
  }

  async function handleLink() {
    if (!selected) return;
    setSaving(true);
    setError(null);
    try {
      const hospital = await linkHospital(enterpriseId, selected.id);
      onLinked(hospital);
      setQuery('');
      setResults(null);
      setSelected(null);
    } catch (err) {
      setError(getErrorMessage(err, 'Não foi possível vincular.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={close} title="Vincular hospital existente"
      description={`Busque um hospital já cadastrado no Cobreai para vincular a ${enterpriseTitle}.`}
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={saving}>Cancelar</Button>
          <Button onClick={handleLink} disabled={!selected} loading={saving}>Vincular</Button>
        </>
      }>
      <label className="relative block">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
        <input type="search" autoFocus value={query}
          onChange={e => { setQuery(e.target.value); setSelected(null); setError(null); }}
          placeholder="Nome do hospital ou cidade" aria-label="Buscar hospital por nome ou cidade"
          className="w-full rounded-lg border border-slate-300 py-2 pr-9 pl-9 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100" />
        {searching && <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-slate-400" />}
      </label>

      <div className="mt-3 min-h-40">
        {query.trim().length < MIN_CHARS ? (
          <p className="py-8 text-center text-sm text-slate-500">Digite pelo menos {MIN_CHARS} caracteres para buscar.</p>
        ) : results && results.length === 0 && !searching ? (
          <p className="py-8 text-center text-sm text-slate-500">Nenhum hospital encontrado. Use “Novo hospital” para cadastrar.</p>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {(results ?? []).map(h => {
              const linked = linkedIds.has(h.id);
              const isSelected = selected?.id === h.id;
              return (
                <li key={h.id}>
                  <button type="button" disabled={linked} aria-pressed={isSelected} onClick={() => setSelected(h)}
                    className={`flex w-full items-center gap-3 px-3 py-2.5 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
                      isSelected ? 'bg-brand-50' : 'hover:bg-slate-50'}`}>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{h.name}</p>
                      {(h.cidade || h.uf) && (
                        <p className="text-xs text-slate-500">{[h.cidade, h.uf].filter(Boolean).join(' - ')}</p>
                      )}
                    </div>
                    {linked ? <span className="text-xs text-slate-500">Já vinculado</span>
                      : isSelected && <Check className="size-4 text-brand-700" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
    </Modal>
  );
}
