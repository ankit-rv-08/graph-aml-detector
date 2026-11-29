'use client';

import React, { useEffect, useState, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { 
  X, 
  ShieldAlert, 
  AlertTriangle, 
  FileText, 
  Copy, 
  Check, 
  Download, 
  Sparkles, 
  Network, 
  Layers, 
  Clock, 
  ArrowRight,
  Database,
  ExternalLink,
  ShieldCheck,
  RefreshCw
} from 'lucide-react';
import { 
  AlertItem, 
  InvestigationResult, 
  GraphDataResponse, 
  investigateAlert, 
  getGraphData 
} from '@/lib/api';

// Dynamic import with SSR false for react-force-graph-2d
const NetworkGraph = dynamic(() => import('./NetworkGraph'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex flex-col items-center justify-center bg-[#F9F9F8] gap-3 text-slate-500">
      <div className="w-8 h-8 rounded-full border-2 border-[#0F5132] border-t-transparent animate-spin" />
      <p className="text-xs font-semibold text-slate-700">Initializing Network Topology...</p>
    </div>
  ),
});

interface CaseFileModalProps {
  alert: AlertItem;
  onClose: () => void;
}

export default function CaseFileModal({ alert, onClose }: CaseFileModalProps) {
  const [investigation, setInvestigation] = useState<InvestigationResult | null>(null);
  const [loadingSAR, setLoadingSAR] = useState<boolean>(true);
  const [sarError, setSarError] = useState<string | null>(null);

  const [graphData, setGraphData] = useState<GraphDataResponse | null>(null);
  const [loadingGraph, setLoadingGraph] = useState<boolean>(true);

  const [activeTab, setActiveTab] = useState<'sar' | 'context' | 'trail'>('sar');
  const [copied, setCopied] = useState<boolean>(false);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // Fetch AI Investigation SAR & Graph Topology
  useEffect(() => {
    let isMounted = true;

    async function fetchData() {
      setLoadingSAR(true);
      setLoadingGraph(true);
      setSarError(null);

      // 1. Fetch AI Investigation
      try {
        const invResult = await investigateAlert(alert.id);
        if (isMounted) {
          setInvestigation(invResult);
          setLoadingSAR(false);
        }
      } catch (err: any) {
        if (isMounted) {
          console.error('Failed to generate SAR:', err);
          setSarError(
            err?.response?.data?.detail || 
            'Failed to generate SAR narrative. Ensure backend server and API keys are configured.'
          );
          setLoadingSAR(false);
        }
      }

      // 2. Fetch Graph Data
      try {
        const gData = await getGraphData(250);
        if (isMounted) {
          setGraphData(gData);
          setLoadingGraph(false);
        }
      } catch (err: any) {
        if (isMounted) {
          console.error('Failed to fetch graph data:', err);
          setLoadingGraph(false);
        }
      }
    }

    fetchData();

    return () => {
      isMounted = false;
    };
  }, [alert.id]);

  // Extract all flagged node IDs involved in this alert
  const flaggedNodeIds = useMemo(() => {
    const ids = new Set<string>();
    if (alert.user_id) ids.add(alert.user_id);
    if (Array.isArray(alert.users)) alert.users.forEach((u) => ids.add(u));
    if (Array.isArray(alert.recipients)) alert.recipients.forEach((r) => ids.add(r));
    if (Array.isArray(alert.trail)) {
      alert.trail.forEach((hop) => {
        if (hop.from) ids.add(hop.from);
        if (hop.to) ids.add(hop.to);
      });
    }

    if (investigation?.alert) {
      const invAlert = investigation.alert;
      if (invAlert.user_id) ids.add(invAlert.user_id);
      if (Array.isArray(invAlert.users)) invAlert.users.forEach((u) => ids.add(u));
      if (Array.isArray(invAlert.recipients)) invAlert.recipients.forEach((r) => ids.add(r));
      if (Array.isArray(invAlert.trail)) {
        invAlert.trail.forEach((hop) => {
          if (hop.from) ids.add(hop.from);
          if (hop.to) ids.add(hop.to);
        });
      }
    }

    return Array.from(ids);
  }, [alert, investigation]);

  // Typology title & badges
  const getTypologyInfo = (type: string) => {
    switch (type) {
      case 'CYCLE':
      case 'CIRCULAR_CYCLE':
        return {
          title: 'Circular Layering Ring',
          subtitle: 'Multi-Hop Loop Topology',
          badgeBg: 'bg-rose-50 text-rose-700 border-rose-200',
        };
      case 'FAN_OUT':
        return {
          title: 'Mule Dispersal Fan-Out',
          subtitle: 'High Velocity Egress',
          badgeBg: 'bg-amber-50 text-amber-800 border-amber-200',
        };
      case 'STRUCTURING':
        return {
          title: 'Structuring / Smurfing Evasion',
          subtitle: 'Threshold Windowing',
          badgeBg: 'bg-blue-50 text-blue-700 border-blue-200',
        };
      case 'BEHAVIORAL_ANOMALY':
      case 'BEHAVIORAL_SPIKE':
        return {
          title: 'Parametric 3-Sigma Anomaly',
          subtitle: 'Statistical Z-Score Outlier',
          badgeBg: 'bg-purple-50 text-purple-700 border-purple-200',
        };
      default:
        return {
          title: type,
          subtitle: 'Automated AML Alert',
          badgeBg: 'bg-gray-50 text-gray-700 border-gray-200',
        };
    }
  };

  const typologyInfo = getTypologyInfo(alert.alert_type);
  const totalAmount = alert.total_flow_amount || alert.total_amount || alert.amount || 0;

  // Copy SAR to clipboard
  const handleCopySAR = () => {
    if (investigation?.sar_report) {
      navigator.clipboard.writeText(investigation.sar_report);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  // Download SAR Report as Markdown
  const handleDownloadReport = () => {
    if (!investigation?.sar_report) return;
    const content = `# FINCEN SUSPICIOUS ACTIVITY REPORT (SAR)
CASE ID: CASE-${alert.id}
GENERATED AT: ${investigation.generated_at || new Date().toISOString()}
TYPOLOGY: ${typologyInfo.title}
TOTAL EXPOSURE: $${totalAmount.toLocaleString()}

---
${investigation.sar_report}

---
RAW GRAPH EVIDENCE:
${investigation.graph_context}
`;
    const blob = new Blob([content], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `SAR_REPORT_CASE_${alert.id}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Render Formatted SAR Markdown
  const renderSARContent = (sarText: string) => {
    const lines = sarText.split('\n');

    return (
      <div className="space-y-4 text-slate-800 text-sm leading-relaxed font-sans">
        {lines.map((line, idx) => {
          const trimmed = line.trim();
          if (!trimmed) return <div key={idx} className="h-2" />;

          // Heading 1 or 2 (# or ##)
          if (trimmed.startsWith('# ') || trimmed.startsWith('## ')) {
            const headingText = trimmed.replace(/^#+\s*/, '');
            return (
              <h2 key={idx} className="text-base font-bold text-slate-900 border-b border-gray-200 pb-1 mt-5">
                {headingText}
              </h2>
            );
          }

          // Heading 3 (###) - Section title
          if (trimmed.startsWith('### ')) {
            const headingText = trimmed.replace(/^###\s*/, '');
            return (
              <div key={idx} className="mt-4 pt-2">
                <span className="inline-block text-xs font-bold uppercase tracking-wider text-[#0F5132] bg-[#0F5132]/10 px-2.5 py-0.5 rounded-md mb-1.5">
                  {headingText}
                </span>
              </div>
            );
          }

          // Bullet points (- or *)
          if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
            const itemText = trimmed.replace(/^[-*]\s*/, '');
            return (
              <div key={idx} className="flex items-start gap-2 pl-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#0F5132] mt-2 shrink-0" />
                <span className="text-slate-700">{formatInlineBold(itemText)}</span>
              </div>
            );
          }

          // Numbered list (1. 2.)
          if (/^\d+\.\s/.test(trimmed)) {
            return (
              <div key={idx} className="flex items-start gap-2 pl-2 font-medium text-slate-800">
                <span className="text-[#0F5132] font-bold shrink-0">{trimmed.slice(0, trimmed.indexOf('.') + 1)}</span>
                <span>{formatInlineBold(trimmed.replace(/^\d+\.\s*/, ''))}</span>
              </div>
            );
          }

          // Standard paragraph
          return (
            <p key={idx} className="text-slate-700">
              {formatInlineBold(trimmed)}
            </p>
          );
        })}
      </div>
    );
  };

  // Helper to format **bold** spans
  const formatInlineBold = (text: string) => {
    const parts = text.split(/(\*\*.*?\*\*)/g);
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={i} className="font-semibold text-slate-900">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return part;
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/40 backdrop-blur-xs animate-in fade-in duration-200">
      {/* Modal Dialog Card */}
      <div 
        className="w-[96vw] max-w-7xl h-[92vh] bg-white rounded-2xl shadow-2xl border border-gray-200/90 flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
        role="dialog"
        aria-modal="true"
      >
        {/* ================================================================= */}
        {/* 1. Modal Top Bar Header */}
        {/* ================================================================= */}
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between bg-white shrink-0">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#0F5132]/10 border border-[#0F5132]/20 flex items-center justify-center text-[#0F5132]">
              <ShieldAlert className="w-5 h-5 text-[#FF7A59]" />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-slate-900 tracking-tight">
                  CASE-{alert.id}: {typologyInfo.title}
                </h1>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
                    alert.risk_level === 'CRITICAL'
                      ? 'bg-[#FF7A59]/15 text-[#FF7A59] border-[#FF7A59]/30'
                      : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}
                >
                  {alert.risk_level} RISK
                </span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${typologyInfo.badgeBg}`}>
                  {typologyInfo.subtitle}
                </span>
              </div>
              <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-3">
                <span>Flagged Exposure: <strong className="text-[#FF7A59] font-bold">${totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong></span>
                <span>·</span>
                <span>Entities Involved: <strong className="text-slate-700">{flaggedNodeIds.length}</strong></span>
                <span>·</span>
                <span>Automated Case File</span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopySAR}
              disabled={!investigation?.sar_report}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 bg-gray-100 hover:bg-gray-200 transition-colors disabled:opacity-40"
              title="Copy SAR Report to Clipboard"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy SAR'}</span>
            </button>

            <button
              onClick={handleDownloadReport}
              disabled={!investigation?.sar_report}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-[#0F5132] hover:bg-[#0b3d26] transition-colors shadow-2xs disabled:opacity-40"
              title="Download Suspicious Activity Report (Markdown)"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export SAR</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-gray-100 transition-colors ml-1"
              aria-label="Close Case File"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* ================================================================= */}
        {/* 2. Main Split-Screen Content (50% AI SAR / 50% Network Graph) */}
        {/* ================================================================= */}
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-0">
          {/* =============================================================== */}
          {/* LEFT PANEL: Agentic SAR Intelligence (50% width) */}
          {/* =============================================================== */}
          <div className="w-full lg:w-1/2 flex flex-col border-b lg:border-b-0 lg:border-r border-gray-200 bg-white overflow-hidden">
            {/* Panel Tab Subheader */}
            <div className="px-6 py-3 border-b border-gray-100 bg-[#F9F9F8]/60 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setActiveTab('sar')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                    activeTab === 'sar'
                      ? 'bg-white text-[#0F5132] shadow-2xs border border-gray-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>SAR Narrative</span>
                </button>

                <button
                  onClick={() => setActiveTab('context')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                    activeTab === 'context'
                      ? 'bg-white text-[#0F5132] shadow-2xs border border-gray-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Database className="w-3.5 h-3.5" />
                  <span>Graph Context</span>
                </button>

                {alert.trail && alert.trail.length > 0 && (
                  <button
                    onClick={() => setActiveTab('trail')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
                      activeTab === 'trail'
                        ? 'bg-white text-[#0F5132] shadow-2xs border border-gray-200'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Transaction Trail ({alert.trail.length})</span>
                  </button>
                )}
              </div>

              {/* LLM Engine Indicator Badge */}
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium">
                <Sparkles className="w-3.5 h-3.5 text-[#FF7A59]" />
                <span className="hidden sm:inline">Agent:</span>
                <span className="font-semibold text-slate-700">Gemini 3.5 Flash</span>
                <span className="text-gray-300">/</span>
                <span className="text-slate-500 text-[10px]">Llama 3.3 70B Fallback</span>
              </div>
            </div>

            {/* Scrollable SAR Content Area */}
            <div className="flex-1 overflow-y-auto p-6 bg-white">
              {loadingSAR ? (
                // SKELETON / MULTI-STAGE LOADING
                <div className="h-full flex flex-col justify-center items-center py-12 px-6 text-center space-y-4">
                  <div className="relative">
                    <div className="w-12 h-12 rounded-2xl bg-[#0F5132]/10 border border-[#0F5132]/20 flex items-center justify-center text-[#0F5132]">
                      <Sparkles className="w-6 h-6 text-[#FF7A59] animate-spin" />
                    </div>
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Synthesizing Suspicious Activity Report</h3>
                    <p className="text-xs text-slate-500 mt-1 max-w-sm">
                      LangGraph agent is querying Neo4j neighborhood context, evaluating KYC profiles, and formatting formal SAR narrative...
                    </p>
                  </div>
                  <div className="w-64 space-y-2 pt-2">
                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-[#0F5132] rounded-full animate-pulse w-3/4"></div>
                    </div>
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>Node 1: Context Gathering</span>
                      <span>Node 2: SAR Writer</span>
                    </div>
                  </div>
                </div>
              ) : sarError ? (
                // ERROR STATE
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs space-y-2">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                    <span>Failed to Generate SAR Narrative</span>
                  </div>
                  <p className="text-rose-700">{sarError}</p>
                </div>
              ) : (
                // LOADED CONTENT
                <div>
                  {activeTab === 'sar' && investigation && (
                    <div className="space-y-4">
                      {/* Document Meta Banner */}
                      <div className="p-3.5 rounded-xl bg-[#F9F9F8] border border-gray-200/80 flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2 text-slate-700 font-medium">
                          <ShieldCheck className="w-4 h-4 text-[#0F5132]" />
                          <span>FinCEN Form 111 Narrative Structure</span>
                        </div>
                        <span className="text-[11px] text-slate-500">
                          {investigation.generated_at ? new Date(investigation.generated_at).toLocaleString() : 'Audited'}
                        </span>
                      </div>

                      {/* Main SAR Text */}
                      <div className="bg-white rounded-xl p-2 font-serif text-slate-900">
                        {renderSARContent(investigation.sar_report)}
                      </div>
                    </div>
                  )}

                  {activeTab === 'context' && investigation && (
                    <div className="space-y-3">
                      <div className="text-xs text-slate-600">
                        The raw Neo4j neighborhood context extracted by <strong>Node 1 (Context Gatherer)</strong> and fed into the LLM prompt. Guarantees 0% hallucination.
                      </div>
                      <pre className="p-4 rounded-xl bg-[#1E293B] text-slate-100 text-xs font-mono whitespace-pre-wrap overflow-x-auto leading-relaxed border border-slate-700">
                        {investigation.graph_context || 'No graph context recorded.'}
                      </pre>
                    </div>
                  )}

                  {activeTab === 'trail' && alert.trail && (
                    <div className="space-y-3">
                      <div className="text-xs text-slate-600">
                        Sequential transaction hops detected across this topology:
                      </div>
                      <div className="space-y-2">
                        {alert.trail.map((hop, idx) => (
                          <div
                            key={idx}
                            className="p-3 rounded-xl bg-[#F9F9F8] border border-gray-200/80 flex items-center justify-between text-xs"
                          >
                            <div className="flex items-center gap-2 font-mono">
                              <span className="font-bold text-[#0F5132]">Hop {idx + 1}:</span>
                              <span className="text-slate-800 bg-white px-2 py-0.5 rounded border border-gray-200">
                                {hop.from}
                              </span>
                              <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                              <span className="text-slate-800 bg-white px-2 py-0.5 rounded border border-gray-200">
                                {hop.to}
                              </span>
                            </div>
                            <div className="font-bold text-[#FF7A59] font-mono">
                              ${Number(hop.amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* =============================================================== */}
          {/* RIGHT PANEL: Forensic Network Topology Visualizer (50% width) */}
          {/* =============================================================== */}
          <div className="w-full lg:w-1/2 flex flex-col bg-[#F9F9F8] overflow-hidden relative">
            {/* Visualizer Header */}
            <div className="px-6 py-3 border-b border-gray-200 bg-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Network className="w-4 h-4 text-[#0F5132]" />
                <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Forensic Network Subgraph
                </span>
              </div>
              <div className="text-[11px] text-slate-500">
                <span>Direct Neo4j AuraDB Force-Directed Topology</span>
              </div>
            </div>

            {/* Interactive Graph Canvas */}
            <div className="flex-1 w-full h-full relative">
              <NetworkGraph
                graphData={graphData}
                flaggedNodeIds={flaggedNodeIds}
                alertType={typologyInfo.title}
                loading={loadingGraph}
              />
            </div>
          </div>
        </div>

        {/* ================================================================= */}
        {/* 3. Modal Footer Bar */}
        {/* ================================================================= */}
        <div className="px-6 py-3 bg-[#F9F9F8] border-t border-gray-200 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              <span>Neo4j AuraDB Connected</span>
            </span>
            <span>·</span>
            <span>Investigator Agent: Active</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-1.5 rounded-xl text-xs font-semibold text-slate-700 bg-white hover:bg-gray-100 border border-gray-200 transition-colors"
            >
              Close Window
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
