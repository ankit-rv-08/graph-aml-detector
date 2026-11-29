'use client';

import React, { useState } from 'react';
import { 
  Settings, 
  Database, 
  Cpu, 
  Sliders, 
  ShieldCheck, 
  Save, 
  Check, 
  Lock, 
  KeyRound, 
  Activity,
  Layers
} from 'lucide-react';

export default function SettingsPage() {
  const [saved, setSaved] = useState(false);
  const [neo4jUri, setNeo4jUri] = useState('neo4j+s://1c702994.databases.neo4j.io');
  const [primaryModel, setPrimaryModel] = useState('gemini-3.5-flash');
  const [fallbackModel, setFallbackModel] = useState('meta-llama/llama-3.3-70b-instruct:free');
  const [zScoreThreshold, setZScoreThreshold] = useState('3.0');
  const [structuringThreshold, setStructuringThreshold] = useState('10000');
  const [cycleMinHop, setCycleMinHop] = useState('10000');
  const [fanOutRecipients, setFanOutRecipients] = useState('5');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto pb-12">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            System & Compliance Settings
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Configure graph database connectivity, AI agent parameters, and deterministic AML detection thresholds.
          </p>
        </div>

        {saved && (
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold animate-in fade-in">
            <Check className="w-4 h-4 text-emerald-600" />
            <span>Parameters Saved Successfully</span>
          </div>
        )}
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Section 1: Database & AuraDB Connectivity */}
        <div className="bg-white rounded-2xl border border-[#E5E5E0] p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-[#0F5132] font-bold text-sm">
            <Database className="w-4 h-4" />
            <span>1. Graph Database Configuration (Neo4j AuraDB)</span>
          </div>
          <p className="text-xs text-slate-500">
            Persistent cloud knowledge graph storing entities, accounts, and directed transactional relationships.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Neo4j Bolt / Routing URI
              </label>
              <input
                type="text"
                value={neo4jUri}
                onChange={(e) => setNeo4jUri(e.target.value)}
                className="w-full bg-[#F9F9F8] text-xs font-mono text-slate-800 px-3 py-2 rounded-xl border border-[#E5E5E0] focus:outline-none focus:ring-2 focus:ring-[#0F5132]/20"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Authentication Status
              </label>
              <div className="flex items-center justify-between px-3 py-2 bg-[#F9F9F8] rounded-xl border border-[#E5E5E0] text-xs text-slate-700">
                <span className="flex items-center gap-1.5 font-medium">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  Authenticated (neo4j)
                </span>
                <Lock className="w-3.5 h-3.5 text-slate-400" />
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Agentic LLM Orchestration */}
        <div className="bg-white rounded-2xl border border-[#E5E5E0] p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-[#0F5132] font-bold text-sm">
            <Cpu className="w-4 h-4" />
            <span>2. Agentic AI & Model Fallback Routing</span>
          </div>
          <p className="text-xs text-slate-500">
            Autonomous multi-hop agent powered by LangGraph for KYC gathering and FinCEN SAR drafting.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Primary LLM Engine
              </label>
              <select
                value={primaryModel}
                onChange={(e) => setPrimaryModel(e.target.value)}
                className="w-full bg-[#F9F9F8] text-xs font-semibold text-slate-800 px-3 py-2 rounded-xl border border-[#E5E5E0] focus:outline-none focus:ring-2 focus:ring-[#0F5132]/20"
              >
                <option value="gemini-3.5-flash">Google Gemini 3.5 Flash (Production)</option>
                <option value="gemini-3.5-flash-lite">Google Gemini 3.5 Flash-Lite (Low Latency)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Zero-Downtime Fallback Engine
              </label>
              <input
                type="text"
                value={fallbackModel}
                onChange={(e) => setFallbackModel(e.target.value)}
                className="w-full bg-[#F9F9F8] text-xs font-mono text-slate-800 px-3 py-2 rounded-xl border border-[#E5E5E0] focus:outline-none focus:ring-2 focus:ring-[#0F5132]/20"
              />
            </div>
          </div>
        </div>

        {/* Section 3: AML Detection Engine Thresholds */}
        <div className="bg-white rounded-2xl border border-[#E5E5E0] p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-[#0F5132] font-bold text-sm">
            <Sliders className="w-4 h-4" />
            <span>3. Quantitative Risk & Typology Thresholds</span>
          </div>
          <p className="text-xs text-slate-500">
            Deterministic math and graph traversal parameters enforcing regulatory thresholds.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Statistical Z-Score Cutoff
              </label>
              <div className="relative">
                <input
                  type="number"
                  step="0.1"
                  value={zScoreThreshold}
                  onChange={(e) => setZScoreThreshold(e.target.value)}
                  className="w-full bg-[#F9F9F8] text-xs font-mono text-slate-800 px-3 py-2 rounded-xl border border-[#E5E5E0] focus:outline-none focus:ring-2 focus:ring-[#0F5132]/20"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-semibold">
                  σ (sigma)
                </span>
              </div>
              <p className="text-[10px] text-slate-400 mt-1">Default: 3.0 (99.7% confidence)</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Structuring Upper Bound
              </label>
              <div className="relative">
                <input
                  type="number"
                  value={structuringThreshold}
                  onChange={(e) => setStructuringThreshold(e.target.value)}
                  className="w-full bg-[#F9F9F8] text-xs font-mono text-slate-800 px-3 py-2 rounded-xl border border-[#E5E5E0] focus:outline-none focus:ring-2 focus:ring-[#0F5132]/20"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-semibold">
                  USD
                </span>
              </div>
              <p className="text-[10px] text-slate-400 mt-1">Default: $10,000 (FinCEN CTR)</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Circular Ring Hop Min
              </label>
              <div className="relative">
                <input
                  type="number"
                  value={cycleMinHop}
                  onChange={(e) => setCycleMinHop(e.target.value)}
                  className="w-full bg-[#F9F9F8] text-xs font-mono text-slate-800 px-3 py-2 rounded-xl border border-[#E5E5E0] focus:outline-none focus:ring-2 focus:ring-[#0F5132]/20"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-semibold">
                  USD
                </span>
              </div>
              <p className="text-[10px] text-slate-400 mt-1">Default: $10,000 to filter noise</p>
            </div>
          </div>
        </div>

        {/* Submit Button */}
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold text-white bg-[#0F5132] hover:bg-[#0b3d26] transition-all shadow-sm"
          >
            <Save className="w-4 h-4" />
            <span>Save Compliance Parameters</span>
          </button>
        </div>
      </form>
    </div>
  );
}
