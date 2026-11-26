import api from './api';
import type {
  Enterprise,
  EnterpriseMember,
  EnterpriseRole,
  UserSearchResult,
} from '../types';

export async function checkMasterAccess(): Promise<void> {
  await api.get('master/me');
}

export async function listEnterprises(): Promise<Enterprise[]> {
  const { data } = await api.get<Enterprise[]>('master/enterprises');
  return data;
}

export async function getEnterprise(id: string): Promise<Enterprise> {
  const { data } = await api.get<Enterprise>(`master/enterprises/${id}`);
  return data;
}

export interface CreateEnterpriseInput {
  title: string;
  primary_color?: string;
  secondary_color?: string;
}

export async function createEnterprise(
  input: CreateEnterpriseInput,
): Promise<Enterprise> {
  const { data } = await api.post<Enterprise>('master/enterprises', input);
  return data;
}

export async function listMembers(
  enterpriseId: string,
): Promise<EnterpriseMember[]> {
  const { data } = await api.get<EnterpriseMember[]>(
    `master/enterprises/${enterpriseId}/users`,
  );
  return data;
}

export async function addMember(
  enterpriseId: string,
  userId: string,
  role: EnterpriseRole,
): Promise<EnterpriseMember> {
  const { data } = await api.post<EnterpriseMember>(
    `master/enterprises/${enterpriseId}/users`,
    { user_id: userId, role },
  );
  return data;
}

export async function updateMemberRole(
  enterpriseId: string,
  memberId: string,
  role: EnterpriseRole,
): Promise<EnterpriseMember> {
  const { data } = await api.patch<EnterpriseMember>(
    `master/enterprises/${enterpriseId}/users/${memberId}/role`,
    { role },
  );
  return data;
}

export async function removeMember(
  enterpriseId: string,
  memberId: string,
): Promise<void> {
  await api.delete(`master/enterprises/${enterpriseId}/users/${memberId}`);
}

export async function searchUsers(search: string): Promise<UserSearchResult[]> {
  const { data } = await api.get<UserSearchResult[]>('master/users', {
    params: { search },
  });
  return data;
}
