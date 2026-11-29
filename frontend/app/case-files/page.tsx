'use client';

import React, { useState, useEffect } from 'react';
import { 
  FolderOpen, 
  ShieldAlert, 
  AlertTriangle, 
  Clock, 
  Users, 
  ArrowRight, 
  ChevronRight,
  Filter,
  CheckCircle2,
  FileText
} from 'lucide-react';
import { getAlerts, AlertItem } from '@/lib/api';
import CaseFileModal from '@/components/CaseFileModal';
import { useSearch } from '@/context/SearchContext';

export default function CaseFilesPage() {
  const { searchQuery } = useSearch();
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'CRITICAL' | 'HIGH' | 'MEDIUM'>('ALL');

  useEffect(() => {
    async function loadCases() {
      try {
        setLoading(true);
        const data: any = await getAlerts();
        const list = Array.isArray(data) ? data : data.alerts || [];
        setAlerts(list);
      } catch (err) {
        console.error('Failed to load case files:', err);
      } finally {
        setLoading(false);
      }
    }
    loadCases();
  }, []);

  const filteredCases = alerts.filter((a) => {
    const matchesRisk = statusFilter === 'ALL' || a.risk_level === statusFilter;
    if (!matchesRisk) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      a.id.toLowerCase().includes(q) ||
      a.alert_type.toLowerCase().includes(q) ||
      (a.user_name && a.user_name.toLowerCase().includes(q)) ||
      (a.user_id && a.user_id.toLowerCase().includes(q))
    );
  });

  const getTypologyTitle = (type: string) => {
    switch (type) {
      case 'CYCLE':
      case 'CIRCULAR_CYCLE':
        return 'Circular Layering Ring';
      case 'FAN_OUT':
        return 'Mule Dispersal Fan-Out';
      case 'STRUCTURING':
        return 'Structuring / Smurfing Evasion';
      case 'BEHAVIORAL_ANOMALY':
      case 'BEHAVIORAL_SPIKE':
        return 'Parametric 3-Sigma Anomaly';
      default:
        return type;
    }
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Active Case Files & Investigations
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#0F5132]/10 text-[#0F5132] border border-[#0F5132]/20">
              {filteredCases.length} Dossiers
            </span>
          </div>
          <p className="text-sm text-slate-600 mt-1">
            Archived and ongoing money laundering investigations with automated FinCEN SAR drafts and graph topology evidence.
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 bg-[#F9F9F8] p-1.5 rounded-xl border border-[#E5E5E0] text-xs font-medium">
          <span className="text-slate-400 text-[11px] px-2 font-semibold uppercase">Risk:</span>
          {(['ALL', 'CRITICAL', 'HIGH', 'MEDIUM'] as const).map((r) => (
            <button
              key={r}
              onClick={() => setStatusFilter(r)}
              className={`px-3 py-1 rounded-lg transition-all ${
                statusFilter === r
                  ? 'bg-[#0F5132] text-white font-bold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* Grid of Case Files */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="bg-white rounded-2xl p-6 border border-[#E5E5E0] shadow-sm animate-pulse space-y-4">
              <div className="h-6 w-32 bg-gray-100 rounded" />
              <div className="h-4 w-48 bg-gray-100 rounded" />
              <div className="h-10 w-full bg-gray-100 rounded-xl" />
            </div>
          ))}
        </div>
      ) : filteredCases.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E5E5E0] p-12 text-center text-slate-500 shadow-sm">
          <FolderOpen className="w-8 h-8 text-slate-400 mx-auto mb-2" />
          <p className="text-sm font-medium">No case files match your search criteria.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCases.map((c) => {
            const amount = c.total_flow_amount || c.total_amount || c.amount || 0;
            const isCritical = c.risk_level === 'CRITICAL';

            return (
              <div
                key={c.id}
                className="bg-white rounded-2xl border border-[#E5E5E0] p-6 shadow-sm hover:shadow-md transition-all flex flex-col justify-between group"
              >
                <div>
                  {/* Top Case Meta */}
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-mono text-xs font-bold text-slate-500 bg-[#F9F9F8] px-2.5 py-1 rounded-md border border-[#E5E5E0]">
                      CASE-{c.id}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
                        isCritical
                          ? 'bg-[#FF7A59]/15 text-[#FF7A59] border-[#FF7A59]/30'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}
                    >
                      {c.risk_level} RISK
                    </span>
                  </div>

                  {/* Title & Typology */}
                  <h3 className="text-base font-bold text-slate-900 group-hover:text-[#0F5132] transition-colors">
                    {getTypologyTitle(c.alert_type)}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                    {c.description || (typeof c.evidence === 'string' ? c.evidence : 'Multi-hop transaction topology flagged by detection engine.')}
                  </p>

                  {/* Exposure Badge */}
                  <div className="mt-4 p-3 bg-[#F9F9F8] rounded-xl border border-[#E5E5E0] flex items-center justify-between">
                    <span className="text-xs text-slate-500 font-medium">Flagged Exposure:</span>
                    <span className="text-base font-extrabold text-[#FF7A59] font-mono">
                      ${amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </div>

                  {/* Entities involved */}
                  <div className="mt-3 text-xs text-slate-600 flex items-center gap-1.5 font-medium">
                    <Users className="w-3.5 h-3.5 text-slate-400" />
                    <span>Entities:</span>
                    <span className="text-slate-800 font-mono text-[11px] truncate">
                      {c.users ? c.users.join(' → ') : c.user_name || c.user_id}
                    </span>
                  </div>
                </div>

                {/* Inspect Action Button */}
                <div className="mt-6 pt-4 border-t border-gray-100 flex items-center justify-between">
                  <span className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    AI SAR Ready
                  </span>
                  <button
                    onClick={() => setSelectedCaseId(c.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-[#0F5132] bg-[#0F5132]/10 hover:bg-[#0F5132] hover:text-white transition-all shadow-2xs"
                  >
                    <span>Inspect Case File</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Case File Split-Screen Modal */}
      <CaseFileModal
        alertId={selectedCaseId}
        isOpen={!!selectedCaseId}
        onClose={() => setSelectedCaseId(null)}
      />
    </div>
  );
}
