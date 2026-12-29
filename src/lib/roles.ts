export type UserRole = "ADMIN" | "CONTINGENTE" | "PESSOAL";

export interface SessionUser {
  id: string;
  username: string;
  name: string;
  role: UserRole;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: "Operador Técnico (Admin)",
  CONTINGENTE: "Operador do Contingente",
  PESSOAL: "Operador da Seção de Pessoal",
};

export function canAccess(role: UserRole, allowed: UserRole[]): boolean {
  return allowed.includes(role);
}
