import api from './api';
import type { MasterHospital, NewHospitalInput } from '../types';

const base = (id: string) => `master/enterprises/${id}/hospitals`;

export async function listEnterpriseHospitals(enterpriseId: string) {
  const { data } = await api.get<MasterHospital[]>(base(enterpriseId));
  return data;
}

export async function searchHospitals(search: string) {
  const { data } = await api.get<MasterHospital[]>('master/hospitals', { params: { search } });
  return data;
}

export async function linkHospital(enterpriseId: string, hospitalId: string) {
  const { data } = await api.post<MasterHospital>(base(enterpriseId), { hospital_id: hospitalId });
  return data;
}

export async function createHospital(enterpriseId: string, input: NewHospitalInput) {
  const { data } = await api.post<MasterHospital>(`${base(enterpriseId)}/new`, input);
  return data;
}

export async function unlinkHospital(enterpriseId: string, hospitalId: string) {
  await api.delete(`${base(enterpriseId)}/${hospitalId}`);
}

/** Endereço pelo CEP (ViaCEP, público). Devolve null se não achar. */
export async function lookupCep(cep: string) {
  const digits = cep.replace(/\D/g, '');
  if (digits.length !== 8) return null;
  try {
    const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
    if (!res.ok) return null;
    const data = await res.json();
    if (data.erro) return null;
    return {
      logradouro: data.logradouro as string,
      bairro: data.bairro as string,
      cidade: data.localidade as string,
      uf: data.uf as string,
    };
  } catch {
    return null;
  }
}
