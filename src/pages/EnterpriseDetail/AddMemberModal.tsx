import { useEffect, useState } from 'react';
import { Check, Loader2, Search, UserPlus } from 'lucide-react';
import Modal from '../../components/Modal';
import Button from '../../components/Button';
import Avatar from '../../components/Avatar';
import RoleSelect from '../../components/RoleSelect';
import { addMember, searchUsers } from '../../services/master';
import { getErrorMessage } from '../../utils/errors';
import { formatCpf } from '../../utils/format';
import type {
  EnterpriseMember,
  EnterpriseRole,
  UserSearchResult,
} from '../../types';

interface Props {
  open: boolean;
  enterpriseId: string;
  enterpriseTitle: string;
  memberUserIds: Set<string>;
  onClose: () => void;
  onAdded: (member: EnterpriseMember, user: UserSearchResult) => void;
}

const MIN_CHARS = 3;

export default function AddMemberModal({
  open,
  enterpriseId,
  enterpriseTitle,
  memberUserIds,
  onClose,
  onAdded,
}: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<UserSearchResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [selected, setSelected] = useState<UserSearchResult | null>(null);
  const [role, setRole] = useState<EnterpriseRole>('org_viewer');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    const term = query.trim();
    setSearchError(null);
    if (term.length < MIN_CHARS) {
      setResults(null);
      setSearching(false);
      return;
    }
    setSearching(true);
    let active = true;
    const timer = window.setTimeout(async () => {
      try {
        const users = await searchUsers(term);
        if (active) setResults(users);
      } catch (err) {
        if (active) setSearchError(getErrorMessage(err, 'Falha na busca.'));
      } finally {
        if (active) setSearching(false);
      }
    }, 350);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  function reset() {
    setQuery('');
    setResults(null);
    setSelected(null);
    setRole('org_viewer');
    setSaveError(null);
  }

  function handleClose() {
    if (saving) return;
    reset();
    onClose();
  }

  async function handleAdd() {
    if (!selected) return;
    setSaving(true);
    setSaveError(null);
    try {
      const member = await addMember(enterpriseId, selected.id, role);
      onAdded(member, selected);
      reset();
    } catch (err) {
      setSaveError(getErrorMessage(err, 'Não foi possível adicionar.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Adicionar usuário"
      description={`Busque um usuário do Cobreai para vincular a ${enterpriseTitle}.`}
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={saving}>
            Cancelar
          </Button>
          <Button onClick={handleAdd} disabled={!selected} loading={saving}>
            <UserPlus className="size-4" />
            Adicionar
          </Button>
        </>
      }
    >
      <label className="relative block">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          autoFocus
          value={query}
          onChange={e => {
            setQuery(e.target.value);
            setSelected(null);
          }}
          placeholder="Nome, e-mail ou CPF"
          aria-label="Buscar usuário por nome, e-mail ou CPF"
          className="w-full rounded-lg border border-slate-300 py-2 pr-9 pl-9 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
        />
        {searching && (
          <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-slate-400" />
        )}
      </label>

      <div className="mt-3 min-h-40">
        {query.trim().length < MIN_CHARS ? (
          <p className="py-8 text-center text-sm text-slate-500">
            Digite pelo menos {MIN_CHARS} caracteres para buscar.
          </p>
        ) : searchError ? (
          <p className="py-8 text-center text-sm text-red-600">{searchError}</p>
        ) : results && results.length === 0 && !searching ? (
          <p className="py-8 text-center text-sm text-slate-500">
            Nenhum usuário encontrado.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {(results ?? []).map(user => {
              const isMember = memberUserIds.has(user.id);
              const isSelected = selected?.id === user.id;
              return (
                <li key={user.id}>
                  <button
                    type="button"
                    disabled={isMember}
                    onClick={() => setSelected(user)}
                    aria-pressed={isSelected}
                    className={`flex w-full items-center gap-3 px-3 py-2.5 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
                      isSelected ? 'bg-brand-50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <Avatar name={user.name} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {user.name}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {user.email}
                        {user.cpf && ` · ${formatCpf(user.cpf)}`}
                      </p>
                    </div>
                    {isMember ? (
                      <span className="text-xs text-slate-500">Já é membro</span>
                    ) : (
                      isSelected && <Check className="size-4 text-brand-700" />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {selected && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-lg bg-slate-50 p-3">
          <label htmlFor="new-member-role" className="text-sm text-slate-700">
            Papel de <strong>{selected.name}</strong>
          </label>
          <RoleSelect id="new-member-role" value={role} onChange={setRole} />
        </div>
      )}

      {saveError && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {saveError}
        </p>
      )}
    </Modal>
  );
}
