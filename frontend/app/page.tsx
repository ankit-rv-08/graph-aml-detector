import React from 'react';
import { ShieldAlert, ArrowRight, Activity, Database, Sparkles } from 'lucide-react';

export default function HomePage() {
  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* View Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Triage & Case Management
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Real-time hybrid AML detection pipeline: Rule-based structuring, statistical Z-score outliers, and Neo4j graph topology traversal.
          </p>
        </div>
      </div>

      {/* Shell Layout Placeholder */}
      <div className="bg-white rounded-2xl border border-gray-200/80 p-8 shadow-2xs">
        <div className="flex items-center gap-4 border-b border-gray-100 pb-6 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-[#0F5132]/10 flex items-center justify-center text-[#0F5132]">
            <ShieldAlert className="w-6 h-6 stroke-[2]" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Awaiting Dashboard Triage Queue (Phase 5.2)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              The Sidebar, TopBar, and API integration are initialized and communicating with the backend at <code className="text-[#0F5132] font-mono bg-emerald-50 px-1 py-0.5 rounded">http://localhost:8000</code>.
            </p>
          </div>
        </div>

        {/* System Pipeline Highlights */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-[#F9F9F8] border border-gray-200/60">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0F5132] mb-1">
              <Database className="w-4 h-4" />
              <span>Neo4j AuraDB</span>
            </div>
            <p className="text-xs text-slate-600">
              100 accounts, 526 transactions, and multi-hop cyclic graph patterns loaded.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#F9F9F8] border border-gray-200/60">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0F5132] mb-1">
              <Activity className="w-4 h-4" />
              <span>Hybrid Detection Suite</span>
            </div>
            <p className="text-xs text-slate-600">
              Structuring smurfing rules, 3-sigma behavioral anomalies, and fan-out networks.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#F9F9F8] border border-gray-200/60">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0F5132] mb-1">
              <Sparkles className="w-4 h-4 text-[#FF7A59]" />
              <span>LangGraph AI Agent</span>
            </div>
            <p className="text-xs text-slate-600">
              Autonomous context gathering and audit-ready SAR generation powered by Gemini.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
