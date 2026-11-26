import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Stethoscope, Trash2, UserPlus, Users } from 'lucide-react';
import Button from '../../components/Button';
import Modal from '../../components/Modal';
import Avatar from '../../components/Avatar';
import RoleSelect from '../../components/RoleSelect';
import { EmptyState, ErrorState, Loading } from '../../components/PageState';
import {
  getEnterprise,
  listMembers,
  removeMember,
  updateMemberRole,
} from '../../services/master';
import { useToast } from '../../hooks/toast';
import { getErrorMessage, getErrorStatus } from '../../utils/errors';
import { formatCpf } from '../../utils/format';
import type { Enterprise, EnterpriseMember, EnterpriseRole } from '../../types';
import { EnterpriseMark } from '../Enterprises';
import EnterpriseTabs from '../../components/EnterpriseTabs';
import AddMemberModal from './AddMemberModal';

export default function EnterpriseDetail() {
  const { enterpriseId = '' } = useParams();
  const toast = useToast();
  const [enterprise, setEnterprise] = useState<Enterprise | null>(null);
  const [members, setMembers] = useState<EnterpriseMember[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [adding, setAdding] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [removing, setRemoving] = useState<EnterpriseMember | null>(null);
  const [removeLoading, setRemoveLoading] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [ent, mem] = await Promise.all([
        getEnterprise(enterpriseId),
        listMembers(enterpriseId),
      ]);
      setEnterprise(ent);
      setMembers(mem);
    } catch (err) {
      if (getErrorStatus(err) === 404 || getErrorStatus(err) === 400) {
        setNotFound(true);
      } else {
        setError(getErrorMessage(err, 'Não foi possível carregar a empresa.'));
      }
    }
  }, [enterpriseId]);

  useEffect(() => {
    load();
  }, [load]);

  const memberUserIds = useMemo(
    () => new Set((members ?? []).map(m => m.user_id)),
    [members],
  );

  async function handleRoleChange(member: EnterpriseMember, role: EnterpriseRole) {
    setUpdatingId(member.id);
    try {
      await updateMemberRole(enterpriseId, member.id, role);
      setMembers(current =>
        (current ?? []).map(m => (m.id === member.id ? { ...m, role } : m)),
      );
      toast.success(`Papel de ${member.user?.name ?? 'usuário'} atualizado.`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Não foi possível alterar o papel.'));
    } finally {
      setUpdatingId(null);
    }
  }

  async function confirmRemove() {
    if (!removing) return;
    setRemoveLoading(true);
    try {
      await removeMember(enterpriseId, removing.id);
      setMembers(current => (current ?? []).filter(m => m.id !== removing.id));
      toast.success(`${removing.user?.name ?? 'Usuário'} removido da empresa.`);
      setRemoving(null);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Não foi possível remover.'));
    } finally {
      setRemoveLoading(false);
    }
  }

  if (notFound) {
    return (
      <EmptyState
        icon={<Users className="size-6" />}
        title="Empresa não encontrada"
        action={
          <Link to="/empresas" className="text-sm font-medium text-brand-700 hover:underline">
            Voltar para empresas
          </Link>
        }
      />
    );
  }

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!enterprise || !members) return <Loading />;

  return (
    <div>
      <Link
        to="/empresas"
        className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="size-4" />
        Empresas
      </Link>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <EnterpriseMark enterprise={enterprise} size="lg" />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {enterprise.title}
            </h1>
            <p className="text-sm text-slate-500">
              {members.length}{' '}
              {members.length === 1 ? 'usuário vinculado' : 'usuários vinculados'}
            </p>
          </div>
        </div>
        <Button onClick={() => setAdding(true)}>
          <UserPlus className="size-4" />
          Adicionar usuário
        </Button>
      </div>

      <EnterpriseTabs enterpriseId={enterprise.id} />

      <section className="mt-6 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {members.length === 0 ? (
          <EmptyState
            icon={<Users className="size-6" />}
            title="Nenhum usuário vinculado"
            description="Adicione usuários do Cobreai para que acessem o hub desta empresa."
            action={
              <Button onClick={() => setAdding(true)}>
                <UserPlus className="size-4" />
                Adicionar usuário
              </Button>
            }
          />
        ) : (
          <table className="w-full text-sm">
            <thead className="hidden border-b border-slate-100 bg-slate-50 text-left text-xs font-medium tracking-wide text-slate-500 uppercase sm:table-header-group">
              <tr>
                <th className="px-4 py-2.5">Usuário</th>
                <th className="px-4 py-2.5">CPF</th>
                <th className="px-4 py-2.5">Papel</th>
                <th className="px-4 py-2.5">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {members.map(member => (
                <tr key={member.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:table-row sm:p-0">
                  <td className="w-full min-w-0 sm:w-auto sm:px-4 sm:py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={member.user?.name ?? '?'} />
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 truncate font-medium">
                          {member.user?.name}
                          {member.is_doctor && (
                            <span
                              className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-xs font-normal text-sky-700"
                              title="Também é médico credenciado nesta empresa"
                            >
                              <Stethoscope className="size-3" />
                              Médico
                            </span>
                          )}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {member.user?.email}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="hidden text-slate-600 sm:table-cell sm:px-4 sm:py-3">
                    {formatCpf(member.user?.cpf) || '—'}
                  </td>
                  <td className="sm:px-4 sm:py-3">
                    <RoleSelect
                      value={member.role}
                      disabled={updatingId === member.id}
                      onChange={role => handleRoleChange(member, role)}
                      aria-label={`Papel de ${member.user?.name}`}
                    />
                  </td>
                  <td className="ml-auto text-right sm:px-4 sm:py-3">
                    <button
                      type="button"
                      onClick={() => setRemoving(member)}
                      className="rounded-md p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                      title="Remover da empresa"
                      aria-label={`Remover ${member.user?.name} da empresa`}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <AddMemberModal
        open={adding}
        enterpriseId={enterprise.id}
        enterpriseTitle={enterprise.title}
        memberUserIds={memberUserIds}
        onClose={() => setAdding(false)}
        onAdded={(member, user) => {
          setAdding(false);
          setMembers(current =>
            [
              ...(current ?? []),
              {
                ...member,
                user: member.user ?? {
                  id: user.id,
                  name: user.name,
                  email: user.email,
                  cpf: user.cpf,
                  cellphone: user.cellphone,
                },
              },
            ].sort((a, b) =>
              (a.user?.name ?? '').localeCompare(b.user?.name ?? ''),
            ),
          );
          toast.success(`${user.name} adicionado a ${enterprise.title}.`);
        }}
      />

      <Modal
        open={!!removing}
        onClose={() => !removeLoading && setRemoving(null)}
        title="Remover usuário"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setRemoving(null)}
              disabled={removeLoading}
            >
              Cancelar
            </Button>
            <Button variant="danger" onClick={confirmRemove} loading={removeLoading}>
              Remover
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Remover <strong>{removing?.user?.name}</strong> de{' '}
          <strong>{enterprise.title}</strong>? A pessoa perde o acesso ao hub
          desta empresa.
          {removing?.is_doctor &&
            ' O credenciamento como médico nesta empresa é mantido.'}
        </p>
      </Modal>
    </div>
  );
}
