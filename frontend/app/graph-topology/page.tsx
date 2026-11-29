'use client';

import React, { useEffect, useState, useRef } from 'react';
import dynamic from 'next/dynamic';
import { 
  Network, 
  RefreshCw, 
  ZoomIn, 
  ZoomOut, 
  Maximize2, 
  Eye, 
  Search, 
  Sliders, 
  Layers,
  Sparkles,
  Info
} from 'lucide-react';
import { getGraphData, GraphDataResponse, GraphNode, GraphLink } from '@/lib/api';

const ForceGraph2D = dynamic(() => import('react-force-graph-2d'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex flex-col items-center justify-center bg-[#F9F9F8] gap-3 text-slate-500">
      <div className="w-8 h-8 rounded-full border-2 border-[#0F5132] border-t-transparent animate-spin" />
      <p className="text-xs font-semibold text-slate-700">Loading Full Network Subgraph...</p>
    </div>
  ),
});

export default function GraphTopologyPage() {
  const fgRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 900, height: 650 });
  const [graphData, setGraphData] = useState<GraphDataResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [hoveredNode, setHoveredNode] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showLabels, setShowLabels] = useState(true);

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
      const data = await getGraphData(350);
      setGraphData(data);
    } catch (err) {
      console.error('Failed to load topology:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Controls
  const handleZoomIn = () => fgRef.current?.zoom(fgRef.current.zoom() * 1.3, 300);
  const handleZoomOut = () => fgRef.current?.zoom(fgRef.current.zoom() * 0.7, 300);
  const handleReset = () => fgRef.current?.zoomToFit(400, 40);

  // Search node focus
  const handleSearchNode = () => {
    if (!searchQuery.trim() || !graphData || !fgRef.current) return;
    const target = graphData.nodes.find(
      (n) =>
        n.id.toLowerCase().includes(searchQuery.toLowerCase().trim()) ||
        n.name.toLowerCase().includes(searchQuery.toLowerCase().trim())
    );
    if (target && (target as any).x !== undefined) {
      fgRef.current.centerAt((target as any).x, (target as any).y, 600);
      fgRef.current.zoom(2.5, 600);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 flex flex-col h-[calc(100vh-8rem)]">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shrink-0">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Interactive Graph Topology Visualizer
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#0F5132]/10 text-[#0F5132] border border-[#0F5132]/20">
              Live AuraDB Session
            </span>
          </div>
          <p className="text-sm text-slate-600 mt-1">
            Global entity transaction network showing counterparty links, directional flows, and anomalous subgraphs.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          {/* Node Search Bar */}
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearchNode()}
              placeholder="Find entity (e.g. USR_0011)..."
              className="bg-white text-xs text-slate-800 placeholder-slate-400 pl-8 pr-3 py-2 rounded-xl border border-[#E5E5E0] focus:outline-none focus:ring-2 focus:ring-[#0F5132]/20 shadow-sm w-56"
            />
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          </div>

          <button
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-[#E5E5E0] rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-all shadow-sm disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#0F5132] ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Subgraph</span>
          </button>
        </div>
      </div>

      {/* Main Full-Page Canvas Card */}
      <div
        ref={containerRef}
        className="flex-1 w-full bg-white rounded-2xl border border-[#E5E5E0] shadow-sm relative overflow-hidden flex flex-col"
      >
        {/* Floating Top Controls */}
        <div className="absolute top-4 left-4 z-10 flex items-center gap-2">
          <div className="bg-white/95 backdrop-blur-xs px-3.5 py-1.5 rounded-xl border border-[#E5E5E0] shadow-sm flex items-center gap-3 text-xs">
            <span className="font-bold text-slate-900 flex items-center gap-1.5">
              <Network className="w-4 h-4 text-[#0F5132]" />
              Topology Telemetry
            </span>
            <span className="text-gray-300">|</span>
            <span className="text-slate-600">
              <strong>{graphData?.node_count || 0}</strong> Entities
            </span>
            <span className="text-slate-600">
              <strong>{graphData?.link_count || 0}</strong> Transactions
            </span>
          </div>
        </div>

        {/* Floating Zoom & Display Controls */}
        <div className="absolute top-4 right-4 z-10 flex items-center gap-1.5 bg-white/95 backdrop-blur-xs p-1 rounded-xl border border-[#E5E5E0] shadow-sm">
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

        {/* Floating Legend */}
        <div className="absolute bottom-4 left-4 z-10 bg-white/95 backdrop-blur-xs px-3.5 py-2.5 rounded-xl border border-[#E5E5E0] shadow-sm text-xs text-slate-600 space-y-1.5">
          <div className="font-bold text-slate-900 text-[10px] uppercase tracking-wider">Topology Legend</div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0F5132]"></span>
            <span>Standard User Account</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF7A59]"></span>
            <span>Flagged / High-Velocity Hub</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-0.5 bg-[#FF7A59]"></span>
            <span>Flagged Flow Loop (Particles active)</span>
          </div>
        </div>

        {/* Force Directed Graph Canvas */}
        {loading ? (
          <div className="h-full flex flex-col justify-center items-center gap-3 text-slate-500">
            <div className="w-8 h-8 rounded-full border-2 border-[#0F5132] border-t-transparent animate-spin" />
            <p className="text-xs font-semibold text-slate-700">Loading Full Network Subgraph...</p>
          </div>
        ) : graphData ? (
          <ForceGraph2D
            ref={fgRef}
            width={dimensions.width}
            height={dimensions.height}
            graphData={graphData as any}
            backgroundColor="#F9F9F8"
            nodeId="id"
            nodeCanvasObject={(node: any, ctx: CanvasRenderingContext2D, globalScale: number) => {
              const isHovered = hoveredNode && hoveredNode.id === node.id;
              const radius = isHovered ? 6 : 4;
              const x = node.x || 0;
              const y = node.y || 0;

              ctx.beginPath();
              ctx.arc(x, y, radius, 0, 2 * Math.PI, false);
              ctx.fillStyle = isHovered ? '#FF7A59' : '#0F5132';
              ctx.fill();
              ctx.lineWidth = 1 / globalScale;
              ctx.strokeStyle = '#FFFFFF';
              ctx.stroke();

              if (showLabels && (isHovered || globalScale > 1.5)) {
                const label = `${node.name || node.id}`;
                const fontSize = Math.max(9 / globalScale, 2.8);
                ctx.font = `${fontSize}px Inter, sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'top';
                ctx.fillStyle = '#0F172A';
                ctx.fillText(label, x, y + radius + 2 / globalScale);
              }
            }}
            linkColor={(link: any) => (link.is_anomaly ? '#FF7A59' : '#CBD5E1')}
            linkWidth={(link: any) => (link.is_anomaly ? 2 : 0.8)}
            linkDirectionalParticles={(link: any) => (link.is_anomaly ? 4 : 0)}
            linkDirectionalParticleSpeed={0.007}
            linkDirectionalParticleColor={() => '#FF7A59'}
            linkDirectionalArrowLength={3.5}
            linkDirectionalArrowRelPos={0.95}
            onNodeHover={(node) => setHoveredNode(node)}
            cooldownTicks={100}
          />
        ) : null}
      </div>
    </div>
  );
}
