import { ROLE_LABELS, type EnterpriseRole } from '../types';

interface RoleSelectProps {
  value: EnterpriseRole;
  onChange: (role: EnterpriseRole) => void;
  disabled?: boolean;
  id?: string;
  'aria-label'?: string;
}

export default function RoleSelect({
  value,
  onChange,
  disabled,
  id,
  ...rest
}: RoleSelectProps) {
  return (
    <select
      id={id}
      value={value}
      disabled={disabled}
      onChange={e => onChange(e.target.value as EnterpriseRole)}
      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 disabled:opacity-60"
      aria-label={rest['aria-label']}
    >
      {(Object.keys(ROLE_LABELS) as EnterpriseRole[]).map(role => (
        <option key={role} value={role}>
          {ROLE_LABELS[role]}
        </option>
      ))}
    </select>
  );
}
