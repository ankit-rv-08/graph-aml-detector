'use client';

import React, { useState, useEffect } from 'react';
import { 
  FileText, 
  Download, 
  ShieldCheck, 
  Clock, 
  AlertTriangle, 
  CheckCircle2, 
  Eye, 
  Building2,
  SendHorizontal
} from 'lucide-react';
import { getAlerts, AlertItem } from '@/lib/api';
import CaseFileModal from '@/components/CaseFileModal';
import { useSearch } from '@/context/SearchContext';

export default function RegulatorySARsPage() {
  const { searchQuery } = useSearch();
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAlertId, setSelectedAlertId] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const data: any = await getAlerts();
        const list = Array.isArray(data) ? data : data.alerts || [];
        setAlerts(list);
      } catch (err) {
        console.error('Failed to load SARs:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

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

  const filteredAlerts = alerts.filter((a) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      a.id.toLowerCase().includes(q) ||
      a.alert_type.toLowerCase().includes(q) ||
      (a.user_name && a.user_name.toLowerCase().includes(q)) ||
      (a.user_id && a.user_id.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Regulatory Suspicious Activity Reports (SAR)
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#0F5132]/10 text-[#0F5132] border border-[#0F5132]/20">
              FinCEN Form 111 Standard
            </span>
          </div>
          <p className="text-sm text-slate-600 mt-1">
            Official narrative dossiers synthesized by LangGraph and Gemini 3.5 Flash with deterministic graph context.
          </p>
        </div>

        {/* Regulatory Status Badge */}
        <div className="flex items-center gap-2 bg-white px-3.5 py-2 rounded-xl border border-[#E5E5E0] shadow-sm text-xs font-medium text-slate-700">
          <ShieldCheck className="w-4 h-4 text-[#0F5132]" />
          <span>FinCEN Direct E-Filing Gateway:</span>
          <span className="font-bold text-emerald-700">Ready</span>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="bg-white rounded-2xl border border-[#E5E5E0] shadow-sm overflow-hidden">
        <div className="p-6 border-b border-[#E5E5E0] flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">Generated SAR Filing Registry</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Form 111 compliant narratives reviewed by the AML Compliance Department.
            </p>
          </div>
          <span className="text-xs text-slate-400 font-mono">
            {filteredAlerts.length} Filings Indexed
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F9F9F8] border-b border-[#E5E5E0] text-slate-500 font-semibold text-xs tracking-wider uppercase">
                <th className="py-3.5 px-6">SAR Case ID</th>
                <th className="py-3.5 px-6">Primary Subject / Network</th>
                <th className="py-3.5 px-6">Identified Typology</th>
                <th className="py-3.5 px-6">Total Exposure</th>
                <th className="py-3.5 px-6">Filing Status</th>
                <th className="py-3.5 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E5E0] text-sm">
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="py-4 px-6"><div className="h-4 w-20 bg-gray-100 rounded" /></td>
                    <td className="py-4 px-6"><div className="h-4 w-32 bg-gray-100 rounded" /></td>
                    <td className="py-4 px-6"><div className="h-4 w-40 bg-gray-100 rounded" /></td>
                    <td className="py-4 px-6"><div className="h-4 w-24 bg-gray-100 rounded" /></td>
                    <td className="py-4 px-6"><div className="h-6 w-24 bg-gray-100 rounded-full" /></td>
                    <td className="py-4 px-6 text-right"><div className="h-8 w-24 bg-gray-100 rounded-lg ml-auto" /></td>
                  </tr>
                ))
              ) : filteredAlerts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400 text-sm">
                    No SAR reports match your current search query.
                  </td>
                </tr>
              ) : (
                filteredAlerts.map((a, idx) => {
                  const amount = a.total_flow_amount || a.total_amount || a.amount || 0;
                  return (
                    <tr key={a.id} className="hover:bg-[#F9F9F8]/80 transition-colors">
                      <td className="py-4 px-6 font-mono text-xs font-bold text-slate-700">
                        SAR-2026-{a.id}
                      </td>
                      <td className="py-4 px-6 text-xs text-slate-800 font-medium">
                        {a.user_name ? (
                          <div>
                            <span className="font-bold text-slate-900">{a.user_name}</span>
                            <div className="font-mono text-slate-400 text-[10px]">{a.user_id}</div>
                          </div>
                        ) : a.users ? (
                          <div className="font-mono text-slate-600">
                            {a.users.slice(0, 3).join(', ')}
                          </div>
                        ) : (
                          a.user_id
                        )}
                      </td>
                      <td className="py-4 px-6 text-xs text-slate-900 font-semibold">
                        {getTypologyTitle(a.alert_type)}
                      </td>
                      <td className="py-4 px-6 font-mono font-bold text-sm text-[#FF7A59]">
                        ${amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-4 px-6">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Audit Verified</span>
                        </span>
                      </td>
                      <td className="py-4 px-6 text-right">
                        <button
                          onClick={() => setSelectedAlertId(a.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-[#0F5132] bg-[#0F5132]/10 hover:bg-[#0F5132] hover:text-white transition-all shadow-2xs"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View SAR & PDF</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Case File / SAR Modal */}
      <CaseFileModal
        alertId={selectedAlertId}
        isOpen={!!selectedAlertId}
        onClose={() => setSelectedAlertId(null)}
      />
    </div>
  );
}
