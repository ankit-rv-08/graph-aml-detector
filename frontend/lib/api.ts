import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 120000, // 2 minutes for LLM generation
});

export interface SystemStatus {
  neo4j: boolean;
  gemini: boolean;
  openrouter: boolean;
  timestamp: string;
}

export interface AlertItem {
  id: string;
  alert_type: 'CYCLE' | 'FAN_OUT' | 'STRUCTURING' | 'BEHAVIORAL_ANOMALY' | string;
  risk_level: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  user_id?: string;
  user_name?: string;
  amount?: number;
  total_amount?: number;
  total_flow_amount?: number;
  users?: string[];
  user_names?: string[];
  hops?: number;
  recipient_count?: number;
  recipients?: string[];
  transaction_count?: number;
  evidence?: any;
  description?: string;
  trail?: Array<{ from: string; to: string; tx: string; amount: number }>;
}

export interface AlertsResponse {
  status: string;
  total_alerts: number;
  critical_count: number;
  high_count: number;
  medium_count: number;
  total_exposure: number;
  total_users_monitored: number;
  alerts: AlertItem[];
}

export interface InvestigationResult {
  status: string;
  alert_id: string;
  alert: AlertItem;
  sar_report: string;
  graph_context: string;
  generated_at?: string;
}

export interface GraphNode {
  id: string;
  name: string;
  group?: string;
  is_flagged?: boolean;
}

export interface GraphLink {
  source: string;
  target: string;
  id: string;
  amount: number;
  timestamp: string;
  is_anomaly: boolean;
  type: string;
}

export interface GraphDataResponse {
  nodes: GraphNode[];
  links: GraphLink[];
  node_count: number;
  link_count: number;
}

// =========================================================================
// API Functions
// =========================================================================

export async function getSystemStatus(): Promise<SystemStatus> {
  const response = await apiClient.get<SystemStatus>('/api/system-status');
  return response.data;
}

export async function getAlerts(refresh: boolean = false): Promise<AlertsResponse> {
  const url = refresh ? '/api/alerts?refresh=true' : '/api/alerts';
  const response = await apiClient.get<AlertsResponse>(url);
  return response.data;
}

export async function investigateAlert(id: string): Promise<InvestigationResult> {
  const response = await apiClient.post<InvestigationResult>(`/api/investigate/${id}`);
  return response.data;
}

export async function getGraphData(limit: number = 250): Promise<GraphDataResponse> {
  const response = await apiClient.get<GraphDataResponse>(`/api/graph-data?limit_transactions=${limit}`);
  return response.data;
}
