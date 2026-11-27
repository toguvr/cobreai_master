import { useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import Modal from '../../components/Modal';
import Button from '../../components/Button';
import TextField from '../../components/TextField';
import { createHospital, lookupCep } from '../../services/hospitals';
import { getErrorMessage } from '../../utils/errors';
import type { MasterHospital, NewHospitalInput } from '../../types';

interface Props {
  open: boolean;
  enterpriseId: string;
  enterpriseTitle: string;
  onClose: () => void;
  onCreated: (hospital: MasterHospital) => void;
}

const EMPTY: Required<NewHospitalInput> = {
  name: '', cep: '', logradouro: '', numero: '', complemento: '', bairro: '', cidade: '', uf: '',
};

function maskCep(value: string) {
  const d = value.replace(/\D/g, '').slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}

export default function NewHospitalModal({ open, enterpriseId, enterpriseTitle, onClose, onCreated }: Props) {
  const [form, setForm] = useState(EMPTY);
  const [cepLoading, setCepLoading] = useState(false);
  const [cepMessage, setCepMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (key: keyof typeof EMPTY, value: string) => setForm(f => ({ ...f, [key]: value }));

  function close() {
    if (saving) return;
    setForm(EMPTY);
    setError(null);
    setCepMessage(null);
    onClose();
  }

  async function handleCep(value: string) {
    const masked = maskCep(value);
    set('cep', masked);
    setCepMessage(null);
    if (masked.replace(/\D/g, '').length !== 8) return;
    setCepLoading(true);
    const address = await lookupCep(masked);
    setCepLoading(false);
    if (!address) {
      setCepMessage('CEP não encontrado. Preencha o endereço manualmente.');
      return;
    }
    setForm(f => ({
      ...f,
      logradouro: address.logradouro || f.logradouro,
      bairro: address.bairro || f.bairro,
      cidade: address.cidade || f.cidade,
      uf: address.uf || f.uf,
    }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (form.name.trim().length < 2) {
      setError('Informe o nome do hospital.');
      return;
    }
    if (form.uf && form.uf.trim().length !== 2) {
      setError('UF deve ter 2 letras.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = Object.fromEntries(
        Object.entries(form).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v !== ''),
      ) as unknown as NewHospitalInput;
      const hospital = await createHospital(enterpriseId, payload);
      setForm(EMPTY);
      onCreated(hospital);
    } catch (err) {
      setError(getErrorMessage(err, 'Não foi possível criar o hospital.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={close} title="Novo hospital"
      description={`O hospital é cadastrado no Cobreai e já fica vinculado a ${enterpriseTitle}.`}
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={saving}>Cancelar</Button>
          <Button type="submit" form="new-hospital" loading={saving}>Criar hospital</Button>
        </>
      }>
      <form id="new-hospital" onSubmit={handleSubmit} className="grid grid-cols-6 gap-3" noValidate>
        <TextField label="Nome do hospital" name="hospital_name" autoFocus className="col-span-6" maxLength={150}
          value={form.name} onChange={e => set('name', e.target.value)} />
        <div className="col-span-6 sm:col-span-2">
          <TextField label="CEP" name="cep" inputMode="numeric" placeholder="00000-000"
            value={form.cep} onChange={e => handleCep(e.target.value)} />
          {cepLoading && (
            <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
              <Loader2 className="size-3 animate-spin" /> Buscando endereço…
            </p>
          )}
          {cepMessage && <p className="mt-1 text-xs text-amber-600">{cepMessage}</p>}
        </div>
        <TextField label="Logradouro" name="logradouro" className="col-span-6 sm:col-span-4"
          value={form.logradouro} onChange={e => set('logradouro', e.target.value)} />
        <TextField label="Número" name="numero" className="col-span-2"
          value={form.numero} onChange={e => set('numero', e.target.value)} />
        <TextField label="Complemento" name="complemento" className="col-span-4"
          value={form.complemento} onChange={e => set('complemento', e.target.value)} />
        <TextField label="Bairro" name="bairro" className="col-span-6 sm:col-span-2"
          value={form.bairro} onChange={e => set('bairro', e.target.value)} />
        <TextField label="Cidade" name="cidade" className="col-span-4 sm:col-span-3"
          value={form.cidade} onChange={e => set('cidade', e.target.value)} />
        <TextField label="UF" name="uf" className="col-span-2 sm:col-span-1" maxLength={2}
          value={form.uf} onChange={e => set('uf', e.target.value.toUpperCase())} />
        <p className="col-span-6 text-xs text-slate-500">
          O endereço é usado para localizar o hospital no mapa (check-in por geolocalização). Taxas, tolerância e distância máxima continuam sendo ajustadas no admin.
        </p>
        {error && <p role="alert" className="col-span-6 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      </form>
    </Modal>
  );
}
