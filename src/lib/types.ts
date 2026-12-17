export type ID = string;

export interface Saving { id: ID; month: string; amount: number; savedTo: string; notes?: string }

/** Anything held at a bank or the post office: savings account, FD, RD, NSC, KVP, SCSS ... */
export interface Deposit {
  id: ID; institution: string; product: string; accountNo?: string;
  amount: number; rate?: number; start?: string; maturity?: string; compounding?: number;
  currentValue?: number; notes?: string;
}
export interface Stock { id: ID; symbol: string; exchange: 'NSE' | 'BSE'; name?: string; quantity: number; avgPrice: number; notes?: string }
export interface Fund { id: ID; schemeCode: string; name: string; units: number; invested: number; monthlySip?: number; notes?: string }
export interface OtherAsset { id: ID; kind: string; name: string; invested?: number; value: number; notes?: string }
export interface Liability { id: ID; kind: string; name: string; outstanding: number; rate?: number; emi?: number; notes?: string }

export interface Settings {
  monthlyGoal: number;
  defaultCompounding: number;
  theme: 'system' | 'light' | 'dark';
  autoRefreshMinutes: number; // 0 = manual only
}

export interface Data {
  savings: Saving[]; deposits: Deposit[]; stocks: Stock[]; funds: Fund[]; otherAssets: OtherAsset[]; liabilities: Liability[];
}
export interface AppState { settings: Settings; data: Data }

export interface Quote { symbol: string; name?: string; price: number; previousClose?: number; currency?: string; asOf?: string }
export interface Nav { code: string; name: string; nav: number; date: string }
export interface LiveCache { quotes: Record<string, Quote>; navs: Record<string, Nav>; fetchedAt?: string }

export interface BackupFile {
  app: 'SavingsTracker'; version: number; exportedAt: string;
  settings?: Settings; data?: Partial<Data>;
}
