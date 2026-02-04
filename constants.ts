import { Industry, SystemScope } from './types';

export const INDUSTRIES = Object.values(Industry);
export const SYSTEM_SCOPES = Object.values(SystemScope);

export const STEPS = [
  { id: 1, title: '基础信息与架构', icon: 'fa-sitemap' },
  { id: 2, title: '业务价值建模', icon: 'fa-chart-line' },
  { id: 3, title: '演进路线规划', icon: 'fa-road' },
];

export const DB_STATUS_KEY = 'ppes_db_status';
export const STORAGE_KEY = 'ppes_current_plan_v2'; // Bump version to handle new data structure