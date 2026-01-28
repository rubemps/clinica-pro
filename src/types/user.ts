export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  position?: string;
  role: UserRole;
  createdAt: string;
  lastLogin?: string;
  isActive: boolean;
  workDays?: string[];
  customPermissions?: UserPermissions;
  avatar?: string; // base64 string
}

export type UserRole = 'admin' | 'manager' | 'user';

export interface UserPermissions {
  dashboard: boolean;
  patients: boolean;
  medicalRecords: boolean;
  schedule: boolean;
  reports: boolean;
  settings: boolean;
  userManagement: boolean;
  scheduleManagement?: boolean;
  serviceManagement?: boolean;
}

export const ROLE_PERMISSIONS: Record<UserRole, UserPermissions> = {
  admin: {
    dashboard: true,
    patients: true,
    medicalRecords: true,
    schedule: true,
    reports: true,
    settings: true,
    userManagement: true,
    scheduleManagement: true,
    serviceManagement: true,
  },
  manager: {
    dashboard: true,
    patients: true,
    medicalRecords: true,
    schedule: true,
    reports: true,
    settings: false,
    userManagement: false,
    scheduleManagement: true,
    serviceManagement: true,
  },
  user: {
    dashboard: true,
    patients: true,
    medicalRecords: false,
    schedule: true,
    reports: false,
    settings: false,
    userManagement: false,
    scheduleManagement: false,
    serviceManagement: false,
  },
};

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrador',
  manager: 'Gerente',
  user: 'Usuário',
};
