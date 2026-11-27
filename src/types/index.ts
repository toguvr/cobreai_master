export type EnterpriseRole = 'org_admin' | 'org_viewer';

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role?: string | null;
}

export interface Enterprise {
  id: string;
  title: string;
  primary_color: string | null;
  secondary_color: string | null;
  logo_url: string | null;
  members_count?: number;
  created_at: string;
  updated_at: string;
}

export interface EnterpriseMember {
  id: string;
  user_id: string;
  enterprise_id: string;
  role: EnterpriseRole;
  is_doctor: boolean;
  created_at: string;
  user?: {
    id: string;
    name: string;
    email: string;
    cpf: string | null;
    cellphone: string | null;
  };
}

export interface UserSearchResult {
  id: string;
  name: string;
  email: string;
  cpf: string | null;
  crm: string | null;
  cellphone: string | null;
  role: string | null;
}

export const ROLE_LABELS: Record<EnterpriseRole, string> = {
  org_admin: 'Administrador',
  org_viewer: 'Visualizador',
};

export interface MasterHospital {
  id: string;
  name: string;
  cidade: string | null;
  uf: string | null;
  linked_at: string | null;
}

export interface NewHospitalInput {
  name: string;
  cep?: string;
  logradouro?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: string;
  uf?: string;
}
