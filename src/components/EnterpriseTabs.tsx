import { NavLink } from 'react-router-dom';
import { FileText, Hospital, Users } from 'lucide-react';

export default function EnterpriseTabs({ enterpriseId }: { enterpriseId: string }) {
  const tab = ({ isActive }: { isActive: boolean }) =>
    `-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-1 pb-2.5 text-sm font-medium transition ${
      isActive ? 'border-brand-700 text-brand-800' : 'border-transparent text-slate-500 hover:text-slate-800'
    }`;
  return (
    <nav className="mt-6 flex gap-5 overflow-x-auto border-b border-slate-200" aria-label="Seções da empresa">
      <NavLink end to={`/empresas/${enterpriseId}`} className={tab}>
        <Users className="size-4" /> Usuários
      </NavLink>
      <NavLink to={`/empresas/${enterpriseId}/hospitais`} className={tab}>
        <Hospital className="size-4" /> Hospitais
      </NavLink>
      <NavLink to={`/empresas/${enterpriseId}/relatorio`} className={tab}>
        <FileText className="size-4" /> Relatório de fechamento
      </NavLink>
    </nav>
  );
}
