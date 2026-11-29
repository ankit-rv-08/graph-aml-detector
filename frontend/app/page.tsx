'use client';

import React, { useEffect, useState } from 'react';
import { 
  ShieldAlert, 
  AlertTriangle, 
  TrendingUp, 
  Users, 
  RefreshCw, 
  ChevronRight, 
  Zap,
  Activity
} from 'lucide-react';
import { getAlerts, AlertItem } from '@/lib/api';
import CaseFileModal from '@/components/CaseFileModal';
import { useSearch } from '@/context/SearchContext';

export default function DashboardPage() {
  const { searchQuery } = useSearch();
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>('ALL');
  const [refreshing, setRefreshing] = useState<boolean>(false);

  // Metrics state
  const [totalExposure, setTotalExposure] = useState<number>(0);
  const [criticalCount, setCriticalCount] = useState<number>(0);
  const [highCount, setHighCount] = useState<number>(0);
  const [totalUsers, setTotalUsers] = useState<number>(100);

  // Selected Alert ID for Case File Modal Drawer
  const [selectedAlert, setSelectedAlert] = useState<string | null>(null);
  const [refreshToast, setRefreshToast] = useState<string | null>(null);

  const fetchAlertsData = async (isRefresh: boolean = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      const data: any = await getAlerts(isRefresh);
      const alertList: AlertItem[] = Array.isArray(data) ? data : data.alerts || [];

      setAlerts(alertList);

      // Compute statistics
      let exposureSum = 0;
      let critCnt = 0;
      let hiCnt = 0;

      alertList.forEach((a) => {
        const amt = a.total_flow_amount || a.total_amount || a.amount || 0;
        exposureSum += amt;
        if (a.risk_level === 'CRITICAL') critCnt++;
        if (a.risk_level === 'HIGH') hiCnt++;
      });

      setTotalExposure(data.total_exposure || exposureSum);
      setCriticalCount(data.critical_count !== undefined ? data.critical_count : critCnt);
      setHighCount(data.high_count !== undefined ? data.high_count : hiCnt);
      setTotalUsers(data.total_users_monitored || 100);

      if (isRefresh) {
        setRefreshToast(`Detection suite refreshed successfully! Indexed ${alertList.length} verified typologies.`);
        setTimeout(() => setRefreshToast(null), 4000);
      }
    } catch (err: any) {
      console.error('Error fetching alerts:', err);
      setError(
        err?.response?.data?.detail || 
        'Could not connect to FastAPI backend at http://localhost:8000. Ensure the backend server is running.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAlertsData();
  }, []);

  // Filtered Alerts by Risk Level & TopBar Search Query
  const filteredAlerts = alerts.filter((a) => {
    const matchesRisk = filter === 'ALL' || a.risk_level === filter;
    if (!matchesRisk) return false;

    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();

    return (
      a.id.toLowerCase().includes(q) ||
      a.alert_type.toLowerCase().includes(q) ||
      (a.user_name && a.user_name.toLowerCase().includes(q)) ||
      (a.user_id && a.user_id.toLowerCase().includes(q)) ||
      (a.description && a.description.toLowerCase().includes(q)) ||
      (Array.isArray(a.users) && a.users.some(u => u.toLowerCase().includes(q))) ||
      (Array.isArray(a.recipients) && a.recipients.some(r => r.toLowerCase().includes(q)))
    );
  });

  const getTypologyLabel = (type: string) => {
    switch (type) {
      case 'CYCLE':
      case 'CIRCULAR_CYCLE':
        return { label: 'Circular Layering Ring', tag: 'Graph Loop (3-Hop)' };
      case 'FAN_OUT':
        return { label: 'Mule Network Fan-Out', tag: 'High Velocity (1h)' };
      case 'STRUCTURING':
        return { label: 'Smurfing / Structuring', tag: 'Threshold Evasion' };
      case 'BEHAVIORAL_ANOMALY':
      case 'BEHAVIORAL_SPIKE':
        return { label: 'Behavioral Anomaly', tag: '3-Sigma Z-Score Outlier' };
      default:
        return { label: type, tag: 'Anomaly' };
    }
  };

  const getAmountDisplay = (alert: AlertItem) => {
    const amt = alert.total_flow_amount || alert.total_amount || alert.amount || 0;
    return `$${amt.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      {/* 1. Page Title & Action Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Triage & Case Management
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Prioritized financial intelligence alerts derived from deterministic rules, statistical variance, and graph traversal.
          </p>
        </div>

        <button
          onClick={() => fetchAlertsData(true)}
          disabled={loading || refreshing}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-[#E5E5E0] rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-all shadow-sm disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 text-[#0F5132] ${refreshing ? 'animate-spin' : ''}`} />
          <span>{refreshing ? 'Scanning Graph...' : 'Refresh Detection Suite'}</span>
        </button>
      </div>

      {/* Success Notification Toast */}
      {refreshToast && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-emerald-900 flex items-center gap-3 shadow-xs animate-in fade-in">
          <Zap className="w-5 h-5 text-emerald-600 shrink-0" />
          <div className="text-xs font-semibold">{refreshToast}</div>
        </div>
      )}

      {/* Error Banner */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-red-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
            <div>
              <div className="text-sm font-bold">API Connection Error</div>
              <div className="text-xs text-red-700 mt-0.5">{error}</div>
            </div>
          </div>
          <button
            onClick={() => fetchAlertsData(true)}
            className="px-4 py-1.5 bg-red-600 text-white rounded-xl text-xs font-semibold hover:bg-red-700 transition-colors shrink-0 shadow-xs"
          >
            Retry Connection
          </button>
        </div>
      )}

      {/* 2. Top Stats Row (4 Cards - Warm Gray Border & Forest Green Icons) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Card 1: Total Exposure Flagged (Retains Warm Coral Accent) */}
        <div className="bg-white rounded-2xl p-6 border border-[#E5E5E0] shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold tracking-wider uppercase mb-2">
            <span>Total Exposure Flagged</span>
            <div className="w-9 h-9 rounded-xl bg-[#FF7A59]/10 border border-[#FF7A59]/20 flex items-center justify-center text-[#FF7A59]">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          {loading ? (
            <div className="h-9 w-36 bg-gray-100 animate-pulse rounded-lg mt-1" />
          ) : (
            <div className="text-3xl font-extrabold text-[#FF7A59] tracking-tight">
              ${totalExposure.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          )}
          <div className="text-xs text-slate-500 mt-2 flex items-center gap-1 font-medium">
            <span>Direct financial capital at risk</span>
          </div>
        </div>

        {/* Card 2: Critical Ring Alerts (Forest Green Icon bg) */}
        <div className="bg-white rounded-2xl p-6 border border-[#E5E5E0] shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold tracking-wider uppercase mb-2">
            <span>Critical Ring Alerts</span>
            <div className="w-9 h-9 rounded-xl bg-[#0F5132]/10 border border-[#0F5132]/20 flex items-center justify-center text-[#0F5132]">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          {loading ? (
            <div className="h-9 w-16 bg-gray-100 animate-pulse rounded-lg mt-1" />
          ) : (
            <div className="text-3xl font-extrabold text-slate-900 tracking-tight">
              {criticalCount}
            </div>
          )}
          <div className="text-xs text-[#FF7A59] mt-2 flex items-center gap-1 font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-[#FF7A59]" />
            <span>High-velocity closed capital loops</span>
          </div>
        </div>

        {/* Card 3: High Priority Alerts (Forest Green Icon bg) */}
        <div className="bg-white rounded-2xl p-6 border border-[#E5E5E0] shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold tracking-wider uppercase mb-2">
            <span>High Priority Alerts</span>
            <div className="w-9 h-9 rounded-xl bg-[#0F5132]/10 border border-[#0F5132]/20 flex items-center justify-center text-[#0F5132]">
              <ShieldAlert className="w-4 h-4" />
            </div>
          </div>
          {loading ? (
            <div className="h-9 w-16 bg-gray-100 animate-pulse rounded-lg mt-1" />
          ) : (
            <div className="text-3xl font-extrabold text-slate-900 tracking-tight">
              {highCount}
            </div>
          )}
          <div className="text-xs text-amber-700 mt-2 flex items-center gap-1 font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />
            <span>Structuring & Mule Fan-Outs</span>
          </div>
        </div>

        {/* Card 4: Total Monitored Entities (Forest Green Icon bg) */}
        <div className="bg-white rounded-2xl p-6 border border-[#E5E5E0] shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold tracking-wider uppercase mb-2">
            <span>Monitored Entities</span>
            <div className="w-9 h-9 rounded-xl bg-[#0F5132]/10 border border-[#0F5132]/20 flex items-center justify-center text-[#0F5132]">
              <Users className="w-4 h-4" />
            </div>
          </div>
          {loading ? (
            <div className="h-9 w-20 bg-gray-100 animate-pulse rounded-lg mt-1" />
          ) : (
            <div className="text-3xl font-extrabold text-slate-900 tracking-tight">
              {totalUsers}
            </div>
          )}
          <div className="text-xs text-emerald-700 mt-2 flex items-center gap-1 font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
            <span>Active accounts on graph network</span>
          </div>
        </div>
      </div>

      {/* 3. The Triage Queue (Data Table Card with Grounded Header) */}
      <div className="bg-white rounded-2xl border border-[#E5E5E0] shadow-sm overflow-hidden">
        {/* Table Header & Controls */}
        <div className="p-6 border-b border-[#E5E5E0] flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold tracking-tight text-slate-900">
                Active Triage Queue
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#0F5132]/10 text-[#0F5132] border border-[#0F5132]/20">
                {filteredAlerts.length} Flagged
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Deterministic compliance rule triggers, parametric Z-score spikes, and topological money laundering cycles.
            </p>
          </div>

          {/* Interactive Risk Level Filter Pills */}
          <div className="flex items-center gap-1.5 bg-[#F9F9F8] p-1.5 rounded-xl border border-[#E5E5E0] text-xs font-medium">
            <span className="text-slate-400 text-[11px] px-2 font-semibold uppercase">Filter:</span>
            {['ALL', 'CRITICAL', 'HIGH', 'MEDIUM'].map((level) => (
              <button
                key={level}
                onClick={() => setFilter(level)}
                className={`px-3 py-1 rounded-lg transition-all ${
                  filter === level
                    ? 'bg-[#0F5132] text-white font-bold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                }`}
              >
                {level}
              </button>
            ))}
          </div>
        </div>

        {/* Data Table with Darkened Table Header */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F9F9F8] border-b border-[#E5E5E0] text-slate-500 font-semibold text-xs tracking-wider uppercase">
                <th className="py-3.5 px-6">Alert ID</th>
                <th className="py-3.5 px-6">Typology & Method</th>
                <th className="py-3.5 px-6">Risk Level</th>
                <th className="py-3.5 px-6">Target Entities</th>
                <th className="py-3.5 px-6">Exposure Amount</th>
                <th className="py-3.5 px-6 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5E0] text-sm font-normal">
              {loading ? (
                // Skeleton Rows
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="py-4 px-6"><div className="h-4 w-16 bg-gray-100 rounded" /></td>
                    <td className="py-4 px-6"><div className="h-4 w-40 bg-gray-100 rounded" /></td>
                    <td className="py-4 px-6"><div className="h-6 w-20 bg-gray-100 rounded-full" /></td>
                    <td className="py-4 px-6"><div className="h-4 w-32 bg-gray-100 rounded" /></td>
                    <td className="py-4 px-6"><div className="h-4 w-24 bg-gray-100 rounded" /></td>
                    <td className="py-4 px-6 text-right"><div className="h-8 w-24 bg-gray-100 rounded-lg ml-auto" /></td>
                  </tr>
                ))
              ) : filteredAlerts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400 text-sm">
                    No active alerts match your current filter ({filter}).
                  </td>
                </tr>
              ) : (
                filteredAlerts.map((alert) => {
                  const typology = getTypologyLabel(alert.alert_type);
                  const isCritical = alert.risk_level === 'CRITICAL';
                  const isHigh = alert.risk_level === 'HIGH';

                  return (
                    <tr 
                      key={alert.id}
                      className="hover:bg-[#F9F9F8]/80 transition-colors group"
                    >
                      {/* Alert ID */}
                      <td className="py-4 px-6 font-mono text-xs font-semibold text-slate-600">
                        {alert.id}
                      </td>

                      {/* Typology */}
                      <td className="py-4 px-6">
                        <div className="font-semibold text-slate-900 leading-tight">
                          {typology.label}
                        </div>
                        <div className="text-[11px] font-medium text-slate-500 mt-0.5">
                          {typology.tag}
                        </div>
                      </td>

                      {/* Risk Badge */}
                      <td className="py-4 px-6">
                        {isCritical ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#FF7A59]/15 text-[#FF7A59] border border-[#FF7A59]/30 shadow-2xs">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#FF7A59] animate-pulse" />
                            CRITICAL
                          </span>
                        ) : isHigh ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />
                            HIGH
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                            MEDIUM
                          </span>
                        )}
                      </td>

                      {/* Target Entities */}
                      <td className="py-4 px-6 text-slate-700 text-xs">
                        {alert.users ? (
                          <div className="font-mono text-slate-800 font-medium">
                            {alert.users.slice(0, 3).join(' → ')}
                          </div>
                        ) : alert.user_name ? (
                          <div>
                            <span className="font-semibold text-slate-900">{alert.user_name}</span>
                            <span className="text-slate-500 font-mono ml-1.5">({alert.user_id})</span>
                          </div>
                        ) : (
                          <span className="font-mono text-slate-600">{alert.user_id || 'Network Entity'}</span>
                        )}
                        <div className="text-[11px] text-slate-500 truncate max-w-xs mt-0.5">
                          {typeof alert.evidence === 'string' 
                            ? alert.evidence 
                            : alert.description || `${alert.transaction_count || 1} transactions flagged`}
                        </div>
                      </td>

                      {/* Exposure */}
                      <td className="py-4 px-6 font-semibold text-slate-900 font-mono text-sm">
                        {getAmountDisplay(alert)}
                      </td>

                      {/* Action Button */}
                      <td className="py-4 px-6 text-right">
                        <button
                          onClick={() => setSelectedAlert(alert.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-[#0F5132] bg-[#0F5132]/10 hover:bg-[#0F5132] hover:text-white transition-all shadow-2xs group-hover:border-transparent"
                        >
                          <span>Investigate</span>
                          <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer */}
        <div className="p-4 bg-[#F9F9F8] border-t border-[#E5E5E0] flex items-center justify-between text-xs text-slate-500 px-6">
          <span>Showing {filteredAlerts.length} of {alerts.length} verified typologies</span>
          <span className="text-[11px] text-slate-400">All alerts verified by deterministic math & graph topology before AI review</span>
        </div>
      </div>

      {/* 4. System Pipeline Architecture Card (Subtle Forest Green Background) */}
      <div className="bg-[#0F5132]/5 rounded-2xl p-6 border border-[#0F5132]/20 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="text-xs font-bold text-[#0F5132] uppercase tracking-wider flex items-center gap-2">
            <Zap className="w-4 h-4 text-[#0F5132]" />
            <span>Multi-Tiered Hybrid Detection Pipeline Architecture</span>
          </div>
          <span className="text-[11px] text-emerald-800 bg-emerald-100/70 px-2 py-0.5 rounded font-semibold border border-emerald-300/60">
            Pipeline Active
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="p-3.5 rounded-xl bg-white border border-[#E5E5E0] shadow-2xs">
            <div className="text-[11px] font-bold text-[#0F5132] uppercase">Tier 1: Rules</div>
            <div className="text-xs font-semibold text-slate-800 mt-1">Structuring / Smurfing</div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              48h sliding window detecting deposits between $9,000 - $9,999.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-white border border-[#E5E5E0] shadow-2xs">
            <div className="text-[11px] font-bold text-[#0F5132] uppercase">Tier 2: Statistics</div>
            <div className="text-xs font-semibold text-slate-800 mt-1">Parametric Z-Score</div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              3-sigma outlier detection against historical user mean & standard deviation.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-white border border-[#E5E5E0] shadow-2xs">
            <div className="text-[11px] font-bold text-[#0F5132] uppercase">Tier 3: Graph Topology</div>
            <div className="text-xs font-semibold text-slate-800 mt-1">Cycles & Mule Fan-Out</div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Cypher path matching for 3-hop closed loops & high-velocity dispersal.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-white border border-[#E5E5E0] shadow-2xs">
            <div className="text-[11px] font-bold text-[#FF7A59] uppercase">Tier 4: Agentic AI</div>
            <div className="text-xs font-semibold text-slate-800 mt-1">LangGraph + Gemini</div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Graph neighborhood context expansion & formal FinCEN SAR drafting.
            </p>
          </div>
        </div>
      </div>

      {/* 5. Split-Screen Case File Sliding Drawer (AI SAR + Force-Directed Graph) */}
      <CaseFileModal
        alertId={selectedAlert}
        isOpen={!!selectedAlert}
        onClose={() => setSelectedAlert(null)}
      />
    </div>
  );
}
