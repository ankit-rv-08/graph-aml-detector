'use client';

import React, { useEffect, useState } from 'react';
import { Search, Bell, CheckCircle2, AlertCircle, RefreshCw, X } from 'lucide-react';
import { getSystemStatus, SystemStatus } from '@/lib/api';
import { useSearch } from '@/context/SearchContext';

export default function TopBar() {
  const { searchQuery, setSearchQuery } = useSearch();
  const [status, setStatus] = useState<SystemStatus>({
    neo4j: false,
    gemini: false,
    openrouter: false,
    timestamp: '',
  });
  const [loading, setLoading] = useState<boolean>(true);

  const fetchStatus = async () => {
    try {
      const data = await getSystemStatus();
      setStatus(data);
    } catch {
      setStatus({
        neo4j: false,
        gemini: false,
        openrouter: false,
        timestamp: new Date().toISOString(),
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
    // Poll telemetry every 30 seconds
    const interval = setInterval(fetchStatus, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <header className="h-16 bg-[#F9F9F8] border-b border-gray-200 px-8 flex items-center justify-between gap-6 shrink-0">
      {/* Search Bar */}
      <div className="relative flex-1 max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search alerts, typologies, names, or accounts..."
          className="w-full bg-white text-sm text-slate-800 placeholder-slate-400 pl-10 pr-9 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#0F5132]/20 focus:border-[#0F5132] transition-all shadow-2xs"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
            title="Clear search"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Right Controls: Telemetry Indicators & Officer Profile */}
      <div className="flex items-center gap-4">
        {/* System Status Telemetry Pills */}
        <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-gray-200 shadow-2xs">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mr-1">
            Engine Health:
          </span>

          {/* Neo4j AuraDB Pill */}
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#F9F9F8]">
            <span
              className={`w-2 h-2 rounded-full ${
                status.neo4j ? 'bg-emerald-500 shadow-xs shadow-emerald-500/50' : 'bg-red-500'
              }`}
            />
            <span className="text-xs font-medium text-slate-700">Neo4j</span>
          </div>

          {/* Gemini AI Pill */}
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#F9F9F8]">
            <span
              className={`w-2 h-2 rounded-full ${
                status.gemini ? 'bg-emerald-500 shadow-xs shadow-emerald-500/50' : 'bg-amber-400'
              }`}
            />
            <span className="text-xs font-medium text-slate-700">Gemini</span>
          </div>

          {/* OpenRouter Fallback Pill */}
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#F9F9F8]">
            <span
              className={`w-2 h-2 rounded-full ${
                status.openrouter ? 'bg-emerald-500' : 'bg-slate-300'
              }`}
            />
            <span className="text-xs font-medium text-slate-700">OpenRouter</span>
          </div>

          <button
            onClick={fetchStatus}
            title="Refresh system status"
            className="text-slate-400 hover:text-slate-700 transition-colors p-1"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Notifications */}
        <button className="relative w-9 h-9 rounded-xl bg-white border border-gray-200 flex items-center justify-center text-slate-600 hover:text-slate-900 transition-colors shadow-2xs">
          <Bell className="w-4 h-4" />
          <span className="w-2 h-2 rounded-full bg-[#FF7A59] absolute top-2 right-2 ring-2 ring-white" />
        </button>

        {/* User Profile Avatar */}
        <div className="flex items-center gap-3 pl-2 border-l border-gray-200">
          <div className="w-9 h-9 rounded-xl bg-[#0F5132] text-white flex items-center justify-center font-semibold text-xs shadow-xs">
            AO
          </div>
          <div className="hidden md:block leading-tight">
            <div className="text-xs font-semibold text-slate-900">Ankith V.</div>
            <div className="text-[11px] text-slate-400">Chief AML Analyst</div>
          </div>
        </div>
      </div>
    </header>
  );
}
