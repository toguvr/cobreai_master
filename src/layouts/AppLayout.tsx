import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Building2, FileText, LogOut, ShieldAlert } from 'lucide-react';
import { useAuth } from '../hooks/auth';
import { checkMasterAccess } from '../services/master';
import { getErrorStatus } from '../utils/errors';
import Avatar from '../components/Avatar';
import Button from '../components/Button';
import { Loading } from '../components/PageState';

type AccessState = 'checking' | 'granted' | 'denied';

export default function AppLayout() {
  const { user, signOut } = useAuth();
  const location = useLocation();
  const [access, setAccess] = useState<AccessState>('checking');

  // O acesso pode ter sido revogado depois do login: confere a cada abertura.
  useEffect(() => {
    let active = true;
    checkMasterAccess()
      .then(() => active && setAccess('granted'))
      .catch(error => {
        if (!active) return;
        setAccess(getErrorStatus(error) === 403 ? 'denied' : 'granted');
      });
    return () => {
      active = false;
    };
  }, []);

  if (access === 'checking') {
    return <Loading label="Verificando acesso…" />;
  }

  if (access === 'denied') {
    return (
      <div className="flex min-h-full items-center justify-center p-6">
        <div className="max-w-sm text-center">
          <ShieldAlert className="mx-auto mb-3 size-10 text-amber-500" />
          <h1 className="text-lg font-semibold">Sem acesso</h1>
          <p className="mt-1 text-sm text-slate-500">
            Seu usuário não tem acesso ao Cobreai Master. Peça para um
            administrador liberar.
          </p>
          <Button className="mt-5" variant="secondary" onClick={signOut}>
            Sair
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
          <NavLink to="/empresas" className="flex items-center gap-2">
            <img
              src="/cobreai-logo-sm.png"
              alt=""
              className="size-8 rounded-md"
            />
            <span className="text-sm font-semibold text-brand-800">
              Cobreai <span className="font-normal text-slate-500">Master</span>
            </span>
          </NavLink>

          <nav className="flex gap-1 text-sm">
            {[
              { to: '/empresas', label: 'Empresas', icon: Building2 },
              { to: '/relatorios', label: 'Relatórios', icon: FileText },
            ].map(item => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition ${
                    isActive || (item.to === '/relatorios' && /\/relatorio$/.test(location.pathname))
                      ? 'bg-brand-50 text-brand-800'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`
                }
              >
                <item.icon className="size-4" />
                <span className="hidden sm:inline">{item.label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-3">
            {user && (
              <div className="hidden items-center gap-2 sm:flex">
                <Avatar name={user.name} />
                <div className="text-right leading-tight">
                  <p className="text-sm font-medium">{user.name}</p>
                  <p className="text-xs text-slate-500">{user.email}</p>
                </div>
              </div>
            )}
            <Button variant="ghost" onClick={signOut} title="Sair">
              <LogOut className="size-4" />
              <span className="hidden sm:inline">Sair</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <Outlet />
      </main>
    </div>
  );
}
