'use client';

import React, { useRef, useEffect, useState, useMemo, useCallback } from 'react';
import ForceGraph2D, { ForceGraphMethods } from 'react-force-graph-2d';
import { ZoomIn, ZoomOut, Maximize2, Target, Eye, Sparkles } from 'lucide-react';
import { GraphDataResponse, GraphNode, GraphLink } from '@/lib/api';

interface NetworkGraphProps {
  graphData: GraphDataResponse | null;
  flaggedNodeIds: string[];
  alertType?: string;
  loading?: boolean;
}

export default function NetworkGraph({
  graphData,
  flaggedNodeIds,
  alertType = 'TRANSACTION_GRAPH',
  loading = false,
}: NetworkGraphProps) {
  const fgRef = useRef<ForceGraphMethods | undefined>(undefined);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 600, height: 500 });
  const [showLabels, setShowLabels] = useState(true);
  const [hoveredNode, setHoveredNode] = useState<any>(null);

  const flaggedSet = useMemo(() => new Set(flaggedNodeIds), [flaggedNodeIds]);

  // Track parent container dimensions
  useEffect(() => {
    const updateDimensions = () => {
      if (containerRef.current) {
        const { clientWidth, clientHeight } = containerRef.current;
        if (clientWidth > 0 && clientHeight > 0) {
          setDimensions({ width: clientWidth, height: clientHeight });
        }
      }
    };

    updateDimensions();
    const ro = new ResizeObserver(() => updateDimensions());
    if (containerRef.current) ro.observe(containerRef.current);

    return () => ro.disconnect();
  }, []);

  // Format node tooltip HTML
  const getNodeTooltip = useCallback(
    (node: any) => {
      const isFlagged = flaggedSet.has(node.id);
      return `
        <div style="background: #1E293B; color: #FFFFFF; padding: 8px 12px; border-radius: 8px; font-size: 11px; box-shadow: 0 4px 12px rgba(0,0,0,0.15); border: 1px solid ${isFlagged ? '#FF7A59' : '#334155'}; font-family: Inter, sans-serif;">
          <div style="font-weight: 700; color: ${isFlagged ? '#FF7A59' : '#10B981'}; display: flex; align-items: center; gap: 4px; margin-bottom: 2px;">
            ${isFlagged ? '🚨 FLAGGED CASE ENTITY' : 'COUNTERPARTY ENTITY'}
          </div>
          <div style="font-size: 12px; font-weight: 600; color: #F8FAFC;">${node.name || 'Unknown'}</div>
          <div style="color: #94A3B8; font-family: monospace; font-size: 10px; margin-top: 2px;">ID: ${node.id}</div>
        </div>
      `;
    },
    [flaggedSet]
  );

  // Format link tooltip HTML
  const getLinkTooltip = useCallback(
    (link: any) => {
      const sId = typeof link.source === 'object' ? link.source.id : link.source;
      const tId = typeof link.target === 'object' ? link.target.id : link.target;
      const isFlagged = flaggedSet.has(sId) && flaggedSet.has(tId);

      return `
        <div style="background: #1E293B; color: #FFFFFF; padding: 8px 12px; border-radius: 8px; font-size: 11px; box-shadow: 0 4px 12px rgba(0,0,0,0.15); border: 1px solid ${isFlagged ? '#FF7A59' : '#334155'}; font-family: Inter, sans-serif;">
          <div style="font-weight: 700; color: ${isFlagged ? '#FF7A59' : '#94A3B8'}; margin-bottom: 2px;">
            ${isFlagged ? '⚠️ SUSPICIOUS FLOW HOP' : 'STANDARD TRANSACTION'}
          </div>
          <div style="font-size: 13px; font-weight: 700; color: #F8FAFC;">
            $${Number(link.amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </div>
          <div style="color: #94A3B8; font-size: 10px; margin-top: 4px;">
            <div>From: <span style="color: #E2E8F0; font-family: monospace;">${sId}</span></div>
            <div>To: <span style="color: #E2E8F0; font-family: monospace;">${tId}</span></div>
          </div>
        </div>
      `;
    },
    [flaggedSet]
  );

  // Custom node canvas drawing
  const drawNode = useCallback(
    (node: any, ctx: CanvasRenderingContext2D, globalScale: number) => {
      const isFlagged = flaggedSet.has(node.id);
      const isHovered = hoveredNode && hoveredNode.id === node.id;
      const x = node.x || 0;
      const y = node.y || 0;

      if (isFlagged) {
        // Flagged Node (Warm Coral #FF7A59)
        const radius = isHovered ? 8 : 6.5;

        // Outer soft glow / pulse ring
        ctx.beginPath();
        ctx.arc(x, y, radius + 4 / globalScale, 0, 2 * Math.PI, false);
        ctx.fillStyle = 'rgba(255, 122, 89, 0.25)';
        ctx.fill();

        // Main Coral circle
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, 2 * Math.PI, false);
        ctx.fillStyle = '#FF7A59';
        ctx.fill();
        ctx.lineWidth = 1.5 / globalScale;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();

        // Always draw label for flagged nodes
        if (showLabels) {
          const label = `${node.name} (${node.id})`;
          const fontSize = Math.max(10 / globalScale, 3);
          ctx.font = `bold ${fontSize}px Inter, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';

          // Background pill for label
          const textWidth = ctx.measureText(label).width;
          const bgPadding = 2 / globalScale;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
          ctx.fillRect(
            x - textWidth / 2 - bgPadding,
            y + radius + 2 / globalScale,
            textWidth + bgPadding * 2,
            fontSize + bgPadding * 2
          );

          // Border for pill
          ctx.strokeStyle = '#FF7A59';
          ctx.lineWidth = 0.5 / globalScale;
          ctx.strokeRect(
            x - textWidth / 2 - bgPadding,
            y + radius + 2 / globalScale,
            textWidth + bgPadding * 2,
            fontSize + bgPadding * 2
          );

          ctx.fillStyle = '#0F172A';
          ctx.fillText(label, x, y + radius + 3 / globalScale);
        }
      } else {
        // Normal Node (Forest Green #0F5132)
        const radius = isHovered ? 5.5 : 3.8;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, 2 * Math.PI, false);
        ctx.fillStyle = '#0F5132';
        ctx.fill();
        ctx.lineWidth = 1 / globalScale;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();

        // Only draw label on hover or if scale is high
        if (showLabels && (isHovered || globalScale > 1.8)) {
          const label = node.name || node.id;
          const fontSize = Math.max(8 / globalScale, 2.5);
          ctx.font = `${fontSize}px Inter, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';

          const textWidth = ctx.measureText(label).width;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
          ctx.fillRect(
            x - textWidth / 2 - 1 / globalScale,
            y + radius + 1.5 / globalScale,
            textWidth + 2 / globalScale,
            fontSize + 1.5 / globalScale
          );

          ctx.fillStyle = '#334155';
          ctx.fillText(label, x, y + radius + 2 / globalScale);
        }
      }
    },
    [flaggedSet, hoveredNode, showLabels]
  );

  // Link styling accessors
  const getLinkColor = useCallback(
    (link: any) => {
      const sId = typeof link.source === 'object' ? link.source.id : link.source;
      const tId = typeof link.target === 'object' ? link.target.id : link.target;
      const isFlagged = flaggedSet.has(sId) && flaggedSet.has(tId);
      return isFlagged ? '#FF7A59' : '#CBD5E1';
    },
    [flaggedSet]
  );

  const getLinkWidth = useCallback(
    (link: any) => {
      const sId = typeof link.source === 'object' ? link.source.id : link.source;
      const tId = typeof link.target === 'object' ? link.target.id : link.target;
      const isFlagged = flaggedSet.has(sId) && flaggedSet.has(tId);
      return isFlagged ? 2.5 : 0.8;
    },
    [flaggedSet]
  );

  const getLinkParticles = useCallback(
    (link: any) => {
      const sId = typeof link.source === 'object' ? link.source.id : link.source;
      const tId = typeof link.target === 'object' ? link.target.id : link.target;
      const isFlagged = flaggedSet.has(sId) && flaggedSet.has(tId);
      return isFlagged ? 4 : 0;
    },
    [flaggedSet]
  );

  // Controls
  const handleZoomIn = () => {
    if (fgRef.current) {
      fgRef.current.zoom(fgRef.current.zoom() * 1.35, 300);
    }
  };

  const handleZoomOut = () => {
    if (fgRef.current) {
      fgRef.current.zoom(fgRef.current.zoom() * 0.75, 300);
    }
  };

  const handleReset = () => {
    if (fgRef.current) {
      fgRef.current.zoomToFit(400, 40);
    }
  };

  const handleFocusFlagged = () => {
    if (!fgRef.current || !graphData || flaggedNodeIds.length === 0) return;
    const nodes = graphData.nodes.filter((n) => flaggedSet.has(n.id) && (n as any).x !== undefined);
    if (nodes.length > 0) {
      const avgX = nodes.reduce((sum, n) => sum + ((n as any).x || 0), 0) / nodes.length;
      const avgY = nodes.reduce((sum, n) => sum + ((n as any).y || 0), 0) / nodes.length;
      fgRef.current.centerAt(avgX, avgY, 600);
      fgRef.current.zoom(2.2, 600);
    } else {
      handleReset();
    }
  };

  // Center on flagged nodes after graph cools down
  const onEngineStop = () => {
    setTimeout(() => {
      handleFocusFlagged();
    }, 200);
  };

  return (
    <div ref={containerRef} className="relative w-full h-full bg-[#F9F9F8] overflow-hidden select-none">
      {/* Floating Toolbar & Status */}
      <div className="absolute top-3 left-3 z-10 flex items-center gap-2">
        <div className="bg-white/95 backdrop-blur-xs px-3 py-1.5 rounded-xl border border-gray-200/80 shadow-xs flex items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF7A59] animate-pulse"></span>
            <span className="font-semibold text-slate-800">
              {flaggedNodeIds.length} Flagged {flaggedNodeIds.length === 1 ? 'Entity' : 'Entities'}
            </span>
          </div>
          <span className="text-gray-300">|</span>
          <span className="text-slate-500 text-[11px]">
            {graphData?.nodes?.length || 0} nodes · {graphData?.links?.length || 0} links
          </span>
        </div>
      </div>

      {/* Floating Action Controls */}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5 bg-white/95 backdrop-blur-xs p-1 rounded-xl border border-gray-200/80 shadow-xs">
        <button
          onClick={handleFocusFlagged}
          title="Focus on Case Entities"
          className="p-1.5 rounded-lg text-slate-600 hover:text-[#0F5132] hover:bg-gray-100 transition-colors flex items-center gap-1 text-xs font-medium"
        >
          <Target className="w-3.5 h-3.5 text-[#FF7A59]" />
          <span className="hidden sm:inline text-[11px]">Focus Case</span>
        </button>

        <button
          onClick={() => setShowLabels(!showLabels)}
          title="Toggle Labels"
          className={`p-1.5 rounded-lg text-xs transition-colors ${
            showLabels ? 'bg-[#0F5132]/10 text-[#0F5132] font-semibold' : 'text-slate-600 hover:bg-gray-100'
          }`}
        >
          <Eye className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-gray-200 my-auto" />

        <button
          onClick={handleZoomIn}
          title="Zoom In"
          className="p-1.5 rounded-lg text-slate-600 hover:bg-gray-100 transition-colors"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={handleZoomOut}
          title="Zoom Out"
          className="p-1.5 rounded-lg text-slate-600 hover:bg-gray-100 transition-colors"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={handleReset}
          title="Fit View"
          className="p-1.5 rounded-lg text-slate-600 hover:bg-gray-100 transition-colors"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Legend Card */}
      <div className="absolute bottom-3 left-3 z-10 bg-white/95 backdrop-blur-xs px-3 py-2 rounded-xl border border-gray-200/80 shadow-xs text-[11px] text-slate-600 space-y-1">
        <div className="font-semibold text-slate-800 text-[10px] uppercase tracking-wider mb-1">Topology Legend</div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#FF7A59] border border-white shadow-2xs"></span>
          <span>Target Case Node ({alertType})</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#0F5132] border border-white shadow-2xs"></span>
          <span>Normal Counterparty Node</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-0.5 bg-[#FF7A59] rounded-full"></div>
          <span>Active Typology Transaction Loop</span>
        </div>
      </div>

      {/* Loading Overlay */}
      {loading && (
        <div className="absolute inset-0 z-20 bg-white/80 backdrop-blur-xs flex flex-col items-center justify-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-[#0F5132] border-t-transparent animate-spin" />
          <p className="text-xs font-semibold text-slate-700">Loading Neo4j Network Graph...</p>
        </div>
      )}

      {/* Main Force Graph Canvas */}
      {graphData && (
        <ForceGraph2D
          ref={fgRef as any}
          width={dimensions.width}
          height={dimensions.height}
          graphData={graphData as any}
          backgroundColor="#F9F9F8"
          nodeId="id"
          nodeCanvasObject={drawNode}
          nodeLabel={getNodeTooltip}
          linkLabel={getLinkTooltip}
          linkColor={getLinkColor}
          linkWidth={getLinkWidth}
          linkDirectionalArrowLength={4}
          linkDirectionalArrowRelPos={0.95}
          linkDirectionalParticles={getLinkParticles}
          linkDirectionalParticleSpeed={0.007}
          linkDirectionalParticleWidth={2.5}
          linkDirectionalParticleColor={() => '#FF7A59'}
          onNodeHover={(node) => setHoveredNode(node)}
          onEngineStop={onEngineStop}
          cooldownTicks={120}
          d3AlphaDecay={0.02}
          d3VelocityDecay={0.3}
        />
      )}
    </div>
  );
}
