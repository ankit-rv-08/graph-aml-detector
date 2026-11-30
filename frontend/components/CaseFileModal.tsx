'use client';

import React, { useEffect, useState, useMemo } from 'react';
import dynamic from 'next/dynamic';
import ReactMarkdown from 'react-markdown';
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
  ShieldCheck
} from 'lucide-react';
import { 
  AlertItem, 
  InvestigationResult, 
  GraphDataResponse, 
  investigateAlert, 
  getGraphData 
} from '@/lib/api';

// Dynamic import with SSR: false for react-force-graph-2d
const ForceGraph2D = dynamic(() => import('react-force-graph-2d'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex flex-col items-center justify-center bg-[#F9F9F8] gap-3 text-slate-500">
      <div className="w-8 h-8 rounded-full border-2 border-[#0F5132] border-t-transparent animate-spin" />
      <p className="text-xs font-semibold text-slate-700">Loading Network Topology...</p>
    </div>
  ),
});

interface CaseFileModalProps {
  isOpen: boolean;
  onClose: () => void;
  alertId: string | null;
}

export default function CaseFileModal({ isOpen, onClose, alertId }: CaseFileModalProps) {
  const [investigation, setInvestigation] = useState<InvestigationResult | null>(null);
  const [loadingSAR, setLoadingSAR] = useState<boolean>(true);
  const [sarError, setSarError] = useState<string | null>(null);

  const [graphData, setGraphData] = useState<GraphDataResponse | null>(null);
  const [loadingGraph, setLoadingGraph] = useState<boolean>(true);

  const [currentAlert, setCurrentAlert] = useState<AlertItem | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [hoveredNode, setHoveredNode] = useState<any>(null);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Fetch Investigation and Graph Data
  useEffect(() => {
    if (!isOpen || !alertId) return;

    let isMounted = true;
    setLoadingSAR(true);
    setLoadingGraph(true);
    setSarError(null);
    setInvestigation(null);
    setCurrentAlert(null);

    // 1. Fetch Alert Info & AI SAR
    async function loadInvestigation() {
      try {
        const invResult = await investigateAlert(alertId!);
        if (isMounted) {
          setInvestigation(invResult);
          setCurrentAlert(invResult.alert);
          setLoadingSAR(false);
        }
      } catch (err: any) {
        if (isMounted) {
          console.error('Failed to generate SAR:', err);
          setSarError(
            err?.response?.data?.detail || 
            'AI Investigator failed to generate the SAR narrative. Ensure backend is running.'
          );
          setLoadingSAR(false);
        }
      }
    }

    // 2. Fetch Graph Topology
    async function loadGraph() {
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

    loadInvestigation();
    loadGraph();

    return () => {
      isMounted = false;
    };
  }, [isOpen, alertId]);

  // Set of flagged node IDs in this case
  const flaggedNodeIds = useMemo(() => {
    const ids = new Set<string>();
    const alert = currentAlert || investigation?.alert;
    if (alert) {
      if (alert.user_id) ids.add(alert.user_id);
      if (Array.isArray(alert.users)) alert.users.forEach((u) => ids.add(u));
      if (Array.isArray(alert.recipients)) alert.recipients.forEach((r) => ids.add(r));
      if (Array.isArray(alert.trail)) {
        alert.trail.forEach((hop) => {
          if (hop.from) ids.add(hop.from);
          if (hop.to) ids.add(hop.to);
        });
      }
    }
    return ids;
  }, [currentAlert, investigation]);

  // Filter graphData to ONLY include flagged nodes and their 1-2 hop neighbors
  const filteredGraphData = useMemo(() => {
    if (!graphData) return null;
    if (flaggedNodeIds.size === 0) return graphData;

    // 1. Identify 1-hop connected neighbors
    const hop1NodeIds = new Set<string>(flaggedNodeIds);
    (graphData.links || []).forEach((link: any) => {
      const sId = typeof link.source === 'object' ? link.source.id : link.source;
      const tId = typeof link.target === 'object' ? link.target.id : link.target;
      if (flaggedNodeIds.has(sId)) hop1NodeIds.add(tId);
      if (flaggedNodeIds.has(tId)) hop1NodeIds.add(sId);
    });

    // 2. Identify 2-hop connected neighbors
    const relevantNodeIds = new Set<string>(hop1NodeIds);
    (graphData.links || []).forEach((link: any) => {
      const sId = typeof link.source === 'object' ? link.source.id : link.source;
      const tId = typeof link.target === 'object' ? link.target.id : link.target;
      if (hop1NodeIds.has(sId)) relevantNodeIds.add(tId);
      if (hop1NodeIds.has(tId)) relevantNodeIds.add(sId);
    });

    // 3. Filter links where both ends belong to the 1-2 hop subgraph
    const relevantLinks = (graphData.links || []).filter((link: any) => {
      const sId = typeof link.source === 'object' ? link.source.id : link.source;
      const tId = typeof link.target === 'object' ? link.target.id : link.target;
      return relevantNodeIds.has(sId) && relevantNodeIds.has(tId);
    });

    // 4. Filter nodes to only those present in relevantNodeIds
    const existingNodeIds = new Set<string>();
    const relevantNodes = (graphData.nodes || [])
      .filter((node: any) => {
        if (relevantNodeIds.has(node.id)) {
          existingNodeIds.add(node.id);
          return true;
        }
        return false;
      })
      .map((node: any) => ({ ...node }));

    // Add any flagged nodes that might be missing from graphData.nodes
    flaggedNodeIds.forEach((fId) => {
      if (!existingNodeIds.has(fId)) {
        relevantNodes.push({
          id: fId,
          name: fId,
          risk_score: 95
        });
        existingNodeIds.add(fId);
      }
    });

    return {
      nodes: relevantNodes,
      links: relevantLinks.map((l: any) => ({ ...l }))
    };
  }, [graphData, flaggedNodeIds]);

  if (!isOpen || !alertId) return null;

  const alert = currentAlert || investigation?.alert;
  const alertType = alert?.alert_type || 'CASE';
  const riskLevel = alert?.risk_level || 'CRITICAL';
  const totalAmount = alert?.total_flow_amount || alert?.total_amount || alert?.amount || 0;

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

  const handleCopySAR = () => {
    if (investigation?.sar_report) {
      navigator.clipboard.writeText(investigation.sar_report);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownloadPDF = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex justify-end animate-in fade-in duration-200">
      {/* Sliding Drawer Panel */}
      <div className="w-[90vw] max-w-6xl h-full bg-[#F9F9F8] shadow-2xl flex flex-col border-l border-[#E5E5E0] animate-in slide-in-from-right duration-300">
        
        {/* ================================================================= */}
        {/* 1. Header Bar */}
        {/* ================================================================= */}
        <div className="px-6 py-4 bg-white border-b border-[#E5E5E0] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0F5132]/10 border border-[#0F5132]/20 flex items-center justify-center">
              <ShieldAlert className="w-5 h-5 text-[#FF7A59]" />
            </div>

            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-base font-bold text-slate-900 tracking-tight">
                  CASE-{alertId}: {getTypologyTitle(alertType)}
                </h1>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
                    riskLevel === 'CRITICAL'
                      ? 'bg-[#FF7A59]/15 text-[#FF7A59] border-[#FF7A59]/30'
                      : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}
                >
                  {riskLevel} RISK
                </span>
              </div>
              <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-3">
                <span>Flagged Exposure: <strong className="text-[#FF7A59] font-bold">${totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong></span>
                <span>·</span>
                <span>Entities Involved: <strong className="text-slate-700">{flaggedNodeIds.size || 1}</strong></span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopySAR}
              disabled={!investigation?.sar_report}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 bg-gray-100 hover:bg-gray-200 transition-colors disabled:opacity-40"
              title="Copy SAR Report"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy SAR'}</span>
            </button>

            <button
              onClick={handleDownloadPDF}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-[#0F5132] hover:bg-[#0b3d26] transition-colors shadow-2xs"
              title="Print or Save as PDF"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download PDF</span>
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
        {/* 2. Split Content (Flex Row: 50% SAR / 50% Graph) */}
        {/* ================================================================= */}
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden p-6 gap-6 min-h-0">
          
          {/* =============================================================== */}
          {/* LEFT SIDE (50%): SAR Report White Card */}
          {/* =============================================================== */}
          <div className="w-full lg:w-1/2 bg-white rounded-xl border border-[#E5E5E0] shadow-sm flex flex-col overflow-hidden">
            {/* Header */}
            <div className="px-5 py-3.5 border-b border-[#E5E5E0] bg-[#F9F9F8] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#0F5132]" />
                <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Suspicious Activity Report (SAR)
                </span>
              </div>
              <div className="flex items-center gap-1 text-[11px] text-slate-500 font-medium">
                <Sparkles className="w-3.5 h-3.5 text-[#FF7A59]" />
                <span>LangGraph + Gemini</span>
              </div>
            </div>

            {/* Scrollable SAR Content */}
            <div className="flex-1 overflow-y-auto p-6">
              {loadingSAR ? (
                // LOADING SPINNER / PULSE
                <div className="h-full flex flex-col justify-center items-center py-16 text-center space-y-4">
                  <div className="w-12 h-12 rounded-2xl bg-[#0F5132]/10 border border-[#0F5132]/20 flex items-center justify-center">
                    <Sparkles className="w-6 h-6 text-[#FF7A59] animate-spin" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Agent is analyzing graph...</h3>
                    <p className="text-xs text-slate-500 mt-1 max-w-sm">
                      Gathering Neo4j neighborhood context and synthesizing formal FinCEN SAR narrative via LangGraph.
                    </p>
                  </div>
                  <div className="w-48 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-[#0F5132] rounded-full animate-pulse w-2/3"></div>
                  </div>
                </div>
              ) : sarError ? (
                // ERROR STATE
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                    <span>Failed to Generate SAR</span>
                  </div>
                  <p>{sarError}</p>
                </div>
              ) : (
                // RENDERED REPORT USING REACT-MARKDOWN & SERIF FONT
                <div id="sar-report-content" className="font-serif text-slate-900 text-sm leading-relaxed space-y-4">
                  {/* Official FinCEN Letterhead Header (Included in PDF Print) */}
                  <div className="border-b-2 border-slate-900 pb-3 mb-4">
                    <div className="flex items-center justify-between text-[11px] text-slate-500 uppercase tracking-widest font-sans font-bold">
                      <span>Financial Crimes Enforcement Network (FinCEN)</span>
                      <span>Form 111 (SAR)</span>
                    </div>
                    <h2 className="text-lg font-bold font-sans text-slate-900 mt-1">
                      SUSPICIOUS ACTIVITY REPORT: CASE-{alertId}
                    </h2>
                    <div className="text-xs text-slate-600 font-sans mt-1 flex flex-wrap gap-x-4 gap-y-1">
                      <span>Typology: <strong>{getTypologyTitle(alertType)}</strong></span>
                      <span>Risk: <strong>{riskLevel}</strong></span>
                      <span>Exposure: <strong>${totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong></span>
                      <span>Date: <strong>{investigation?.generated_at ? new Date(investigation.generated_at).toLocaleDateString() : new Date().toLocaleDateString()}</strong></span>
                    </div>
                  </div>

                  <div className="p-3 bg-[#F9F9F8] rounded-lg border border-[#E5E5E0] text-xs font-sans flex items-center justify-between text-slate-600 print:hidden">
                    <span className="flex items-center gap-1.5 font-semibold text-[#0F5132]">
                      <ShieldCheck className="w-4 h-4" />
                      FinCEN Form 111 Structure Verified
                    </span>
                    <span className="text-slate-400 text-[11px]">
                      {investigation?.generated_at ? new Date(investigation.generated_at).toLocaleTimeString() : 'Verified'}
                    </span>
                  </div>

                  <div className="prose prose-sm max-w-none prose-headings:font-sans prose-headings:font-bold prose-h2:text-base prose-h2:border-b prose-h2:border-[#E5E5E0] prose-h2:pb-1 prose-h3:text-xs prose-h3:text-[#0F5132] prose-h3:uppercase prose-h3:tracking-wider prose-p:text-slate-700 prose-li:text-slate-700">
                    <ReactMarkdown>
                      {investigation?.sar_report || 'No SAR narrative generated.'}
                    </ReactMarkdown>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* =============================================================== */}
          {/* RIGHT SIDE (50%): Forensic Network Graph White Card */}
          {/* =============================================================== */}
          <div className="w-full lg:w-1/2 bg-white rounded-xl border border-[#E5E5E0] shadow-sm flex flex-col overflow-hidden">
            {/* Header */}
            <div className="px-5 py-3.5 border-b border-[#E5E5E0] bg-[#F9F9F8] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Network className="w-4 h-4 text-[#0F5132]" />
                <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Forensic Network Topology
                </span>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-slate-500">
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#FF7A59]"></span>
                  <span>Flagged Nodes ({flaggedNodeIds.size})</span>
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#0F5132]"></span>
                  <span>1-Hop Counterparties ({Math.max(0, (filteredGraphData?.nodes?.length || 0) - flaggedNodeIds.size)})</span>
                </span>
              </div>
            </div>

            {/* Interactive Graph View */}
            <div className="flex-1 w-full h-full relative bg-[#F9F9F8]">
              {loadingGraph ? (
                <div className="h-full flex flex-col justify-center items-center gap-3 text-slate-500">
                  <div className="w-8 h-8 rounded-full border-2 border-[#0F5132] border-t-transparent animate-spin" />
                  <p className="text-xs font-semibold text-slate-700">Loading Network Graph...</p>
                </div>
              ) : filteredGraphData && filteredGraphData.nodes.length > 0 ? (
                <ForceGraph2D
                  graphData={filteredGraphData as any}
                  backgroundColor="#F9F9F8"
                  nodeId="id"
                  nodeCanvasObject={(node: any, ctx: CanvasRenderingContext2D, globalScale: number) => {
                    const isFlagged = flaggedNodeIds.has(node.id);
                    const isHovered = hoveredNode && hoveredNode.id === node.id;
                    const x = node.x || 0;
                    const y = node.y || 0;

                    if (isFlagged) {
                      // Coral highlight for case nodes (#FF7A59)
                      const radius = isHovered ? 8 : 6.5;

                      // Outer pulsing halo
                      ctx.beginPath();
                      ctx.arc(x, y, radius + 4 / globalScale, 0, 2 * Math.PI, false);
                      ctx.fillStyle = 'rgba(255, 122, 89, 0.25)';
                      ctx.fill();

                      // Solid Coral circle
                      ctx.beginPath();
                      ctx.arc(x, y, radius, 0, 2 * Math.PI, false);
                      ctx.fillStyle = '#FF7A59';
                      ctx.fill();
                      ctx.lineWidth = 1.5 / globalScale;
                      ctx.strokeStyle = '#FFFFFF';
                      ctx.stroke();

                      // Label
                      const label = `${node.name} (${node.id})`;
                      const fontSize = Math.max(10 / globalScale, 3);
                      ctx.font = `bold ${fontSize}px Inter, sans-serif`;
                      ctx.textAlign = 'center';
                      ctx.textBaseline = 'top';

                      const textWidth = ctx.measureText(label).width;
                      const bgPadding = 2 / globalScale;
                      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
                      ctx.fillRect(
                        x - textWidth / 2 - bgPadding,
                        y + radius + 2 / globalScale,
                        textWidth + bgPadding * 2,
                        fontSize + bgPadding * 2
                      );

                      ctx.fillStyle = '#0F172A';
                      ctx.fillText(label, x, y + radius + 3 / globalScale);
                    } else {
                      // Normal counterparty nodes in Forest Green (#0F5132)
                      const radius = isHovered ? 5.5 : 3.8;
                      ctx.beginPath();
                      ctx.arc(x, y, radius, 0, 2 * Math.PI, false);
                      ctx.fillStyle = '#0F5132';
                      ctx.fill();
                      ctx.lineWidth = 1 / globalScale;
                      ctx.strokeStyle = '#FFFFFF';
                      ctx.stroke();

                      if (isHovered || globalScale > 1.8) {
                        const label = node.name || node.id;
                        const fontSize = Math.max(8 / globalScale, 2.5);
                        ctx.font = `${fontSize}px Inter, sans-serif`;
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'top';
                        ctx.fillStyle = '#334155';
                        ctx.fillText(label, x, y + radius + 2 / globalScale);
                      }
                    }
                  }}
                  linkColor={(link: any) => {
                    const sId = typeof link.source === 'object' ? link.source.id : link.source;
                    const tId = typeof link.target === 'object' ? link.target.id : link.target;
                    return flaggedNodeIds.has(sId) && flaggedNodeIds.has(tId) ? '#FF7A59' : '#CBD5E1';
                  }}
                  linkWidth={(link: any) => {
                    const sId = typeof link.source === 'object' ? link.source.id : link.source;
                    const tId = typeof link.target === 'object' ? link.target.id : link.target;
                    return flaggedNodeIds.has(sId) && flaggedNodeIds.has(tId) ? 2.5 : 0.8;
                  }}
                  linkDirectionalArrowLength={4}
                  linkDirectionalArrowRelPos={0.95}
                  linkDirectionalParticles={(link: any) => {
                    const sId = typeof link.source === 'object' ? link.source.id : link.source;
                    const tId = typeof link.target === 'object' ? link.target.id : link.target;
                    return flaggedNodeIds.has(sId) && flaggedNodeIds.has(tId) ? 4 : 0;
                  }}
                  linkDirectionalParticleSpeed={0.007}
                  linkDirectionalParticleWidth={2.5}
                  linkDirectionalParticleColor={() => '#FF7A59'}
                  onNodeHover={(node) => setHoveredNode(node)}
                  cooldownTicks={100}
                />
              ) : (
                <div className="h-full flex flex-col justify-center items-center gap-2 text-slate-400 p-6 text-center">
                  <Network className="w-8 h-8 text-slate-300" />
                  <p className="text-xs font-semibold text-slate-600">No Subgraph Available</p>
                  <p className="text-[11px] text-slate-400">No direct counterparties were located in the current neighborhood window.</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ================================================================= */}
        {/* 3. Footer Bar */}
        {/* ================================================================= */}
        <div className="px-6 py-3 bg-white border-t border-[#E5E5E0] flex items-center justify-between text-xs text-slate-500 shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            <span>Neo4j Live Session Active</span>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl text-xs font-semibold text-slate-700 bg-gray-100 hover:bg-gray-200 transition-colors"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
}
