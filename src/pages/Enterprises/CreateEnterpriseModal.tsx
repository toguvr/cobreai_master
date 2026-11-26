import { useState, type FormEvent } from 'react';
import Modal from '../../components/Modal';
import Button from '../../components/Button';
import TextField from '../../components/TextField';
import { createEnterprise } from '../../services/master';
import { getErrorMessage } from '../../utils/errors';
import type { Enterprise } from '../../types';

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: (enterprise: Enterprise) => void;
}

const DEFAULT_PRIMARY = '#195460';
const DEFAULT_SECONDARY = '#4E9594';

export default function CreateEnterpriseModal({
  open,
  onClose,
  onCreated,
}: Props) {
  const [title, setTitle] = useState('');
  const [primary, setPrimary] = useState(DEFAULT_PRIMARY);
  const [secondary, setSecondary] = useState(DEFAULT_SECONDARY);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function reset() {
    setTitle('');
    setPrimary(DEFAULT_PRIMARY);
    setSecondary(DEFAULT_SECONDARY);
    setError(null);
  }

  function handleClose() {
    if (saving) return;
    reset();
    onClose();
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = title.trim();
    if (trimmed.length < 2) {
      setError('Informe o nome da empresa (mínimo 2 caracteres).');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const enterprise = await createEnterprise({
        title: trimmed,
        primary_color: primary,
        secondary_color: secondary,
      });
      reset();
      onCreated(enterprise);
    } catch (err) {
      setError(getErrorMessage(err, 'Não foi possível criar a empresa.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Nova empresa"
      description="Depois de criar, você poderá adicionar usuários a ela."
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" form="create-enterprise" loading={saving}>
            Criar empresa
          </Button>
        </>
      }
    >
      <form
        id="create-enterprise"
        onSubmit={handleSubmit}
        className="space-y-4"
        noValidate
      >
        <TextField
          label="Nome da empresa"
          name="title"
          autoFocus
          maxLength={120}
          placeholder="Ex.: Nexus Anestesiologia"
          value={title}
          onChange={e => setTitle(e.target.value)}
          error={error ?? undefined}
        />

        <div className="grid grid-cols-2 gap-4">
          <ColorField
            label="Cor primária"
            value={primary}
            onChange={setPrimary}
          />
          <ColorField
            label="Cor secundária"
            value={secondary}
            onChange={setSecondary}
          />
        </div>
      </form>
    </Modal>
  );
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-700">
        {label}
      </span>
      <span className="flex items-center gap-2 rounded-lg border border-slate-300 px-2 py-1.5">
        <input
          type="color"
          value={value}
          onChange={e => onChange(e.target.value)}
          className="size-7 cursor-pointer rounded border-0 bg-transparent p-0"
        />
        <span className="font-mono text-sm uppercase text-slate-600">
          {value}
        </span>
      </span>
    </label>
  );
}
