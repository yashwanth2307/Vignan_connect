import { SetMetadata } from '@nestjs/common';

export const PERMISSIONS_KEY = 'permissions';

export const ADMIN_PERMISSION_CATALOG = [
  { key: 'ADD_STUDENTS', label: 'Add Students & Bulk Import', category: 'Students' },
  { key: 'EDIT_STUDENTS', label: 'Edit Student Records & Promotions', category: 'Students' },
  { key: 'DELETE_STUDENTS', label: 'Archive / Delete Students', category: 'Students' },
  { key: 'ADD_FACULTY', label: 'Add & Manage Faculty Accounts', category: 'Faculty' },
  { key: 'MANAGE_DEPARTMENTS', label: 'Manage Departments & Sections', category: 'Academics' },
  { key: 'MANAGE_SUBJECTS', label: 'Manage Subjects, Regulations & Course Offerings', category: 'Academics' },
  { key: 'MANAGE_TIMETABLE', label: 'Manage Timetables & Academic Calendar', category: 'Academics' },
  { key: 'MANAGE_ATTENDANCE', label: 'Manage & Override Attendance Records', category: 'Academics' },
  { key: 'MANAGE_ADMISSIONS', label: 'Manage Admissions CRM & Onboarding', category: 'Admissions' },
  { key: 'MANAGE_FEES', label: 'Manage Fee Structures, Dues & Bus Fees', category: 'Finance' },
  { key: 'MANAGE_LIBRARY', label: 'Manage Library Catalog & Circulation', category: 'Library' },
  { key: 'VIEW_PLACEMENTS', label: 'View Placements & TPO Analytics', category: 'Placements' },
  { key: 'VIEW_REPORTS', label: 'View Institutional Reports & AI Analytics', category: 'Reporting' },
  { key: 'MANAGE_ADMINS', label: 'Create & Manage Other Admin Accounts (Restricted)', category: 'Governance' },
] as const;

export const RequirePermissions = (...permissions: string[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);
