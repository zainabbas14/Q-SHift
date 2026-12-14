import { BookOpen, Bot, Cpu, FlaskConical, Network, ShieldCheck } from 'lucide-react';

export const modules = [
  { id: 'agent', label: 'Migration agent', icon: Bot },
  { id: 'attack', label: 'Attack lab', icon: FlaskConical },
  { id: 'migration', label: 'PQC migration', icon: ShieldCheck },
  { id: 'resources', label: 'Resource estimator', icon: Cpu },
  { id: 'bb84', label: 'BB84 channel', icon: Network },
  { id: 'guide', label: 'Field guide', icon: BookOpen },
] as const;
export type Module = (typeof modules)[number]['id'];
export function initialModule(): Module {
  return modules.find((x) => `#${x.id}` === location.hash)?.id ?? 'agent';
}
