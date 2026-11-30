'use client';

import React, { useEffect, useState, useRef, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { 
  Network, 
  RefreshCw, 
  ZoomIn, 
  ZoomOut, 
  Maximize2, 
  Eye, 
  Search, 
  ShieldAlert,
  Layers,
  Sparkles,
  Filter
} from 'lucide-react';
import { 
  getGraphData, 
  getAlerts, 
  GraphDataResponse, 
  AlertItem 
} from '@/lib/api';

const ForceGraph2D = dynamic(() => import('react-force-graph-2d'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex flex-col items-center justify-center bg-[#F9F9F8] gap-3 text-slate-500">
      <div className="w-8 h-8 rounded-full border-2 border-[#0F5132] border-t-transparent animate-spin" />
      <p className="text-xs font-semibold text-slate-700">Loading Network Subgraph...</p>
    </div>
  ),
});

export default function GraphTopologyPage() {
  const fgRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 900, height: 650 });
  const [graphData, setGraphData] = useState<GraphDataResponse | null>(null);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [hoveredNode, setHoveredNode] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showLabels, setShowLabels] = useState(true);

  // Subgraph and Filter Controls
  const [viewMode, setViewMode] = useState<'flagged' | 'all'>('flagged');
  const [hopDepth, setHopDepth] = useState<1 | 2>(2);
  const [typologyFilter, setTypologyFilter] = useState<string>('ALL');

  // Resize handler
  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        setDimensions({
          width: containerRef.current.clientWidth,
          height: containerRef.current.clientHeight,
        });
      }
    };
    updateSize();
    const ro = new ResizeObserver(() => updateSize());
    if (containerRef.current) ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [gData, aData] = await Promise.all([
        getGraphData(350),
        getAlerts().catch(() => ({ alerts: [], count: 0 }))
      ]);
      setGraphData(gData);
      setAlerts(aData.alerts || []);
    } catch (err) {
      console.error('Failed to load topology:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Compute Flagged Case Node IDs
  const flaggedCaseNodeIds = useMemo(() => {
    const ids = new Set<string>();
    alerts.forEach((alert) => {
      if (typologyFilter !== 'ALL' && alert.alert_type !== typologyFilter) {
        return;
      }
      if (alert.user_id) ids.add(alert.user_id);
      if (Array.isArray(alert.users)) alert.users.forEach((u) => ids.add(u));
      if (Array.isArray(alert.recipients)) alert.recipients.forEach((r) => ids.add(r));
      if (Array.isArray(alert.trail)) {
        alert.trail.forEach((hop) => {
          if (hop.from) ids.add(hop.from);
          if (hop.to) ids.add(hop.to);
        });
      }
    });
    return ids;
  }, [alerts, typologyFilter]);

  // Compute 1-2 Hop Subgraph
  const { displayData, hop1NodeIds, hop2NodeIds } = useMemo(() => {
    if (!graphData) {
      return { displayData: null, hop1NodeIds: new Set<string>(), hop2NodeIds: new Set<string>() };
    }

    if (viewMode === 'all') {
      return { 
        displayData: graphData, 
        hop1NodeIds: new Set<string>(), 
        hop2NodeIds: new Set<string>() 
      };
    }

    // 1. Hop 0: Case nodes
    const h0 = new Set<string>(flaggedCaseNodeIds);
    const h1 = new Set<string>();
    const h2 = new Set<string>();

    const rawLinks = graphData.links || [];

    // Find 1-Hop neighbors
    rawLinks.forEach((link: any) => {
      const sId = typeof link.source === 'object' ? link.source.id : link.source;
      const tId = typeof link.target === 'object' ? link.target.id : link.target;

      if (h0.has(sId) && !h0.has(tId)) h1.add(tId);
      if (h0.has(tId) && !h0.has(sId)) h1.add(sId);
    });

    // Find 2-Hop neighbors if enabled
    if (hopDepth >= 2) {
      rawLinks.forEach((link: any) => {
        const sId = typeof link.source === 'object' ? link.source.id : link.source;
        const tId = typeof link.target === 'object' ? link.target.id : link.target;

        if (h1.has(sId) && !h0.has(tId) && !h1.has(tId)) h2.add(tId);
        if (h1.has(tId) && !h0.has(sId) && !h1.has(sId)) h2.add(sId);
      });
    }

    // Combine all included node IDs
    const includedNodeIds = new Set<string>([...h0, ...h1, ...(hopDepth >= 2 ? h2 : [])]);

    // Filter links where BOTH ends belong to the included set
    const filteredLinks = rawLinks.filter((link: any) => {
      const sId = typeof link.source === 'object' ? link.source.id : link.source;
      const tId = typeof link.target === 'object' ? link.target.id : link.target;
      return includedNodeIds.has(sId) && includedNodeIds.has(tId);
    });

    // Filter nodes
    const existingIds = new Set<string>();
    const filteredNodes = (graphData.nodes || [])
      .filter((n: any) => {
        if (includedNodeIds.has(n.id)) {
          existingIds.add(n.id);
          return true;
        }
        return false;
      })
      .map((n: any) => ({ ...n }));

    // Inject any flagged nodes that may have zero links in current sample
    h0.forEach((cid) => {
      if (!existingIds.has(cid)) {
        filteredNodes.push({ id: cid, name: cid, risk_score: 95 });
        existingIds.add(cid);
      }
    });

    return {
      displayData: {
        nodes: filteredNodes,
        links: filteredLinks.map((l: any) => ({ ...l })),
        node_count: filteredNodes.length,
        link_count: filteredLinks.length
      },
      hop1NodeIds: h1,
      hop2NodeIds: h2
    };
  }, [graphData, flaggedCaseNodeIds, viewMode, hopDepth]);

  // Controls
  const handleZoomIn = () => fgRef.current?.zoom(fgRef.current.zoom() * 1.3, 300);
  const handleZoomOut = () => fgRef.current?.zoom(fgRef.current.zoom() * 0.7, 300);
  const handleReset = () => fgRef.current?.zoomToFit(400, 40);

  // Search node focus
  const handleSearchNode = () => {
    if (!searchQuery.trim() || !displayData || !fgRef.current) return;
    const target = displayData.nodes.find(
      (n: any) =>
        n.id.toLowerCase().includes(searchQuery.toLowerCase().trim()) ||
        (n.name && n.name.toLowerCase().includes(searchQuery.toLowerCase().trim()))
    );
    if (target && (target as any).x !== undefined) {
      fgRef.current.centerAt((target as any).x, (target as any).y, 600);
      fgRef.current.zoom(2.5, 600);
    }
  };

  return (
    <div className="space-y-4 max-w-7xl mx-auto pb-8 flex flex-col h-[calc(100vh-7.5rem)]">
      {/* Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shrink-0">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Interactive Graph Topology Visualizer
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#0F5132]/10 text-[#0F5132] border border-[#0F5132]/20">
              AuraDB Live Session
            </span>
          </div>
          <p className="text-xs text-slate-600 mt-0.5">
            Compliance investigation graph isolating flagged typologies and multi-hop counterparty clusters.
          </p>
        </div>

        {/* View Mode & Hop Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Subgraph vs Full View Segmented Control */}
          <div className="inline-flex bg-white rounded-xl border border-[#E5E5E0] p-1 shadow-2xs">
            <button
              onClick={() => setViewMode('flagged')}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                viewMode === 'flagged'
                  ? 'bg-[#0F5132] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Flagged Subgraphs
            </button>
            <button
              onClick={() => setViewMode('all')}
              className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                viewMode === 'all'
                  ? 'bg-[#0F5132] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Full Network
            </button>
          </div>

          {/* Hop Depth Toggle (when in flagged mode) */}
          {viewMode === 'flagged' && (
            <div className="inline-flex items-center gap-1 bg-white rounded-xl border border-[#E5E5E0] px-2 py-1 shadow-2xs text-xs text-slate-600">
              <span className="text-[11px] font-medium text-slate-400">Expansion:</span>
              <button
                onClick={() => setHopDepth(1)}
                className={`px-2 py-0.5 rounded text-xs font-bold transition-all ${
                  hopDepth === 1 ? 'bg-[#0F5132]/10 text-[#0F5132]' : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                1-Hop
              </button>
              <button
                onClick={() => setHopDepth(2)}
                className={`px-2 py-0.5 rounded text-xs font-bold transition-all ${
                  hopDepth === 2 ? 'bg-[#0F5132]/10 text-[#0F5132]' : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                2-Hops
              </button>
            </div>
          )}

          {/* Node Search Bar */}
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearchNode()}
              placeholder="Find entity (e.g. USR_0011)..."
              className="bg-white text-xs text-slate-800 placeholder-slate-400 pl-8 pr-3 py-1.5 rounded-xl border border-[#E5E5E0] focus:outline-none focus:ring-2 focus:ring-[#0F5132]/20 shadow-2xs w-48"
            />
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          </div>

          <button
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#E5E5E0] rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-all shadow-2xs disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#0F5132] ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Main Full-Page Canvas Card */}
      <div
        ref={containerRef}
        className="flex-1 w-full bg-white rounded-2xl border border-[#E5E5E0] shadow-sm relative overflow-hidden flex flex-col"
      >
        {/* Floating Top Left Telemetry */}
        <div className="absolute top-4 left-4 z-10 flex flex-col gap-2">
          <div className="bg-white/95 backdrop-blur-xs px-3.5 py-1.5 rounded-xl border border-[#E5E5E0] shadow-sm flex items-center gap-3 text-xs">
            <span className="font-bold text-slate-900 flex items-center gap-1.5">
              <Network className="w-4 h-4 text-[#0F5132]" />
              {viewMode === 'flagged' ? `Flagged Subgraph (${hopDepth}-Hop)` : 'Global Network View'}
            </span>
            <span className="text-gray-300">|</span>
            <span className="text-slate-600">
              <strong>{displayData?.nodes?.length || 0}</strong> Entities
            </span>
            <span className="text-slate-600">
              <strong>{displayData?.links?.length || 0}</strong> Flows
            </span>
          </div>

          {/* Typology Quick Filter Pills */}
          {viewMode === 'flagged' && (
            <div className="flex items-center gap-1.5 bg-white/95 backdrop-blur-xs p-1 rounded-xl border border-[#E5E5E0] shadow-2xs text-[11px]">
              <span className="px-2 text-slate-400 font-medium">Filter:</span>
              {[
                { label: 'All', key: 'ALL' },
                { label: 'Structuring', key: 'STRUCTURING' },
                { label: 'Anomaly', key: 'BEHAVIORAL_ANOMALY' },
                { label: 'Fan-Out', key: 'FAN_OUT' },
                { label: 'Cycle', key: 'CYCLE' }
              ].map((t) => (
                <button
                  key={t.key}
                  onClick={() => setTypologyFilter(t.key)}
                  className={`px-2 py-0.5 rounded-md font-medium transition-all ${
                    typologyFilter === t.key
                      ? 'bg-[#0F5132] text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Floating Top Right Zoom Controls */}
        <div className="absolute top-4 right-4 z-10 flex items-center gap-1 bg-white/95 backdrop-blur-xs p-1 rounded-xl border border-[#E5E5E0] shadow-sm">
          <button
            onClick={() => setShowLabels(!showLabels)}
            title="Toggle Labels"
            className={`p-1.5 rounded-lg text-xs transition-colors ${
              showLabels ? 'bg-[#0F5132]/10 text-[#0F5132] font-semibold' : 'text-slate-600 hover:bg-gray-100'
            }`}
          >
            <Eye className="w-4 h-4" />
          </button>
          <div className="w-px h-4 bg-gray-200" />
          <button
            onClick={handleZoomIn}
            className="p-1.5 rounded-lg text-slate-600 hover:bg-gray-100 transition-colors"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={handleZoomOut}
            className="p-1.5 rounded-lg text-slate-600 hover:bg-gray-100 transition-colors"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            onClick={handleReset}
            className="p-1.5 rounded-lg text-slate-600 hover:bg-gray-100 transition-colors"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>

        {/* Floating Bottom Left Legend */}
        <div className="absolute bottom-4 left-4 z-10 bg-white/95 backdrop-blur-xs px-3.5 py-2.5 rounded-xl border border-[#E5E5E0] shadow-sm text-xs text-slate-600 space-y-1.5">
          <div className="font-bold text-slate-900 text-[10px] uppercase tracking-wider">Topology Legend</div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF7A59]"></span>
            <span>Flagged Case Node ({flaggedCaseNodeIds.size})</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0F5132]"></span>
            <span>1-Hop Counterparty ({hop1NodeIds.size})</span>
          </div>
          {hopDepth >= 2 && viewMode === 'flagged' && (
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#475569]"></span>
              <span>2-Hop Neighbor ({hop2NodeIds.size})</span>
            </div>
          )}
          <div className="flex items-center gap-2">
            <span className="w-3 h-0.5 bg-[#FF7A59]"></span>
            <span>Suspicious Flow (Animated Particles)</span>
          </div>
        </div>

        {/* Force Directed Graph Canvas */}
        {loading ? (
          <div className="h-full flex flex-col justify-center items-center gap-3 text-slate-500">
            <div className="w-8 h-8 rounded-full border-2 border-[#0F5132] border-t-transparent animate-spin" />
            <p className="text-xs font-semibold text-slate-700">Loading Network Subgraph...</p>
          </div>
        ) : displayData && displayData.nodes.length > 0 ? (
          <ForceGraph2D
            ref={fgRef}
            width={dimensions.width}
            height={dimensions.height}
            graphData={displayData as any}
            backgroundColor="#F9F9F8"
            nodeId="id"
            nodeCanvasObject={(node: any, ctx: CanvasRenderingContext2D, globalScale: number) => {
              const isCase = flaggedCaseNodeIds.has(node.id);
              const isHop1 = hop1NodeIds.has(node.id);
              const isHovered = hoveredNode && hoveredNode.id === node.id;
              const x = node.x || 0;
              const y = node.y || 0;

              if (isCase) {
                // Coral for Case Nodes
                const radius = isHovered ? 8 : 6.5;

                // Pulsing Halo
                ctx.beginPath();
                ctx.arc(x, y, radius + 3 / globalScale, 0, 2 * Math.PI, false);
                ctx.fillStyle = 'rgba(255, 122, 89, 0.25)';
                ctx.fill();

                // Solid Circle
                ctx.beginPath();
                ctx.arc(x, y, radius, 0, 2 * Math.PI, false);
                ctx.fillStyle = '#FF7A59';
                ctx.fill();
                ctx.lineWidth = 1.5 / globalScale;
                ctx.strokeStyle = '#FFFFFF';
                ctx.stroke();

                if (showLabels) {
                  const label = `${node.name || node.id}`;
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
                }
              } else if (isHop1) {
                // Forest Green for 1-Hop Neighbors
                const radius = isHovered ? 6 : 4.5;
                ctx.beginPath();
                ctx.arc(x, y, radius, 0, 2 * Math.PI, false);
                ctx.fillStyle = '#0F5132';
                ctx.fill();
                ctx.lineWidth = 1 / globalScale;
                ctx.strokeStyle = '#FFFFFF';
                ctx.stroke();

                if (showLabels && (isHovered || globalScale > 1.4)) {
                  const label = `${node.name || node.id}`;
                  const fontSize = Math.max(8 / globalScale, 2.5);
                  ctx.font = `${fontSize}px Inter, sans-serif`;
                  ctx.textAlign = 'center';
                  ctx.textBaseline = 'top';
                  ctx.fillStyle = '#334155';
                  ctx.fillText(label, x, y + radius + 2 / globalScale);
                }
              } else {
                // Slate for 2-Hop or generic nodes
                const radius = isHovered ? 5 : 3.5;
                ctx.beginPath();
                ctx.arc(x, y, radius, 0, 2 * Math.PI, false);
                ctx.fillStyle = '#64748B';
                ctx.fill();
                ctx.lineWidth = 0.8 / globalScale;
                ctx.strokeStyle = '#FFFFFF';
                ctx.stroke();

                if (showLabels && (isHovered || globalScale > 1.8)) {
                  const label = `${node.name || node.id}`;
                  const fontSize = Math.max(7.5 / globalScale, 2.2);
                  ctx.font = `${fontSize}px Inter, sans-serif`;
                  ctx.textAlign = 'center';
                  ctx.textBaseline = 'top';
                  ctx.fillStyle = '#64748B';
                  ctx.fillText(label, x, y + radius + 2 / globalScale);
                }
              }
            }}
            linkColor={(link: any) => {
              const sId = typeof link.source === 'object' ? link.source.id : link.source;
              const tId = typeof link.target === 'object' ? link.target.id : link.target;
              return flaggedCaseNodeIds.has(sId) || flaggedCaseNodeIds.has(tId) ? '#FF7A59' : '#CBD5E1';
            }}
            linkWidth={(link: any) => {
              const sId = typeof link.source === 'object' ? link.source.id : link.source;
              const tId = typeof link.target === 'object' ? link.target.id : link.target;
              return flaggedCaseNodeIds.has(sId) || flaggedCaseNodeIds.has(tId) ? 2.2 : 0.8;
            }}
            linkDirectionalParticles={(link: any) => {
              const sId = typeof link.source === 'object' ? link.source.id : link.source;
              const tId = typeof link.target === 'object' ? link.target.id : link.target;
              return flaggedCaseNodeIds.has(sId) || flaggedCaseNodeIds.has(tId) ? 3 : 0;
            }}
            linkDirectionalParticleSpeed={0.007}
            linkDirectionalParticleWidth={2}
            linkDirectionalParticleColor={() => '#FF7A59'}
            linkDirectionalArrowLength={3.5}
            linkDirectionalArrowRelPos={0.95}
            onNodeHover={(node) => setHoveredNode(node)}
            cooldownTicks={100}
          />
        ) : (
          <div className="h-full flex flex-col justify-center items-center gap-2 text-slate-400 p-6 text-center">
            <Network className="w-8 h-8 text-slate-300" />
            <p className="text-xs font-semibold text-slate-600">No Subgraph Available for Selected Filter</p>
            <p className="text-[11px] text-slate-400">Switch to Full Network or clear typology filters.</p>
          </div>
        )}
      </div>
    </div>
  );
}
