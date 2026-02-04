export enum Industry {
  TMT = '科技/互联网 (TMT)',
  FINANCE = '金融 (Finance)',
  MANUFACTURING = '制造 (Manufacturing)',
  CONSUMER = '消费 (Consumer)',
  REAL_ESTATE = '房地产 (Real Estate)',
  LOGISTICS = '物流 (Logistics)',
  MEDICAL = '医疗 (Medical)',
  ENERGY = '能源 (Energy)',
  SERVICES = '现代服务 (Modern Services)',
  ENTERTAINMENT = '文教娱乐 (Entertainment)'
}

export enum SystemScope {
  CONTENT = '内容生产',
  MARKETING = '营销体系',
  TRANSACTION = '交易履约',
  OPERATIONS = '营运系统 (商品/价格/库存)',
  SCM = '供应链 (SCM)',
  WMS = '仓储 (WMS)',
  TMS = '配送 (TMS)',
  SOCIAL = '社交互动',
  ERP = '财务/ERP',
  CRM = '客户管理 (CRM)',
  FUNCTIONAL = '职能管理 (OA/HR/财务)',
  GENERAL = '通用能力 (大数据/AI/低代码)'
}

export enum AIProvider {
  GEMINI = 'gemini',
  QWEN = 'qwen'
}

export interface AIConfig {
  provider: AIProvider;
  apiKey: string;
  endpoint?: string;
  modelName?: string;
}

export interface ArchitectureNode {
  id: string;
  scopes: SystemScope[];
  description: string;
  imageUrl?: string; // Blob URL for temporary display
  base64Data?: string; // Persisted Base64 data (without prefix for logic, or with prefix for easy use)
}

export interface BusinessScenario {
  id: string;
  processNode: string;
  role: string;
  capability: string;
  value: string;
  gap: string;
}

export interface CompetitorRow {
  id: string;
  data: string[];
}

export interface RoadmapItem {
  id: string;
  moduleName: string;
  isKeyFocus: boolean;
  quarter: string;
  milestone: string;
  metrics: string;
}

export interface PlanningData {
  // Step 1
  projectName: string;
  industry: Industry | '';
  scopes: SystemScope[];
  architecture: ArchitectureNode[];
  
  // Step 2
  scenarios: BusinessScenario[];
  competitorHeaders: string[];
  competitorRows: CompetitorRow[];
  industrySummary: string;
  
  // Step 3
  roadmap: RoadmapItem[];

  // Meta
  lastUpdated: number;
  cachedReport?: string; // Cache the generated markdown for history export
}

export interface HistoryRecord {
  id: number;
  project_name: string;
  updated_at: string;
  data: PlanningData;
}

export const INITIAL_DATA: PlanningData = {
  projectName: '',
  industry: '',
  scopes: [],
  architecture: [],
  scenarios: [],
  competitorHeaders: ["产品领域", "产品模块", "产品功能描述", "业务价值", "竞品1", "竞品2", "自己"],
  competitorRows: [],
  industrySummary: '',
  roadmap: [],
  lastUpdated: Date.now(),
  cachedReport: ''
};

export const DEFAULT_SUPABASE_URL = "https://lnwiqirwjeeeahsjgzwg.supabase.co";
export const DEFAULT_SUPABASE_KEY = "sb_publishable_qd1RTtdhHNEj1cQMDY2kTw_FjpDI7RT";

export const DEFAULT_QWEN_ENDPOINT = "https://dashscope.aliyuncs.com/compatible-mode/v1";
export const DEFAULT_QWEN_KEY = "sk-04b4d0e1038c4fe2abb8dcbaefe2ac56";
export const DEFAULT_QWEN_MODEL = "qwen-plus";