'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  Shield, 
  LayoutDashboard, 
  FolderOpen, 
  Settings, 
  Network, 
  FileText,
  Building2,
  Lock
} from 'lucide-react';

export default function Sidebar() {
  const pathname = usePathname();

  const navItems = [
    { name: 'Dashboard', href: '/', icon: LayoutDashboard },
    { name: 'Case Files', href: '/case-files', icon: FolderOpen },
    { name: 'Graph Topology', href: '/graph-topology', icon: Network },
    { name: 'Regulatory SARs', href: '/regulatory-sars', icon: FileText },
    { name: 'Settings', href: '/settings', icon: Settings },
  ];

  return (
    <aside className="w-64 bg-white border-r border-gray-200 flex flex-col justify-between shrink-0 select-none">
      {/* Brand Header */}
      <div>
        <div className="h-16 px-6 flex items-center gap-3 border-b border-gray-100">
          <div className="w-9 h-9 rounded-xl bg-[#0F5132] flex items-center justify-center text-white shadow-sm">
            <Shield className="w-5 h-5 text-white stroke-[2.2]" />
          </div>
          <div>
            <div className="text-base font-bold tracking-tight text-slate-900 leading-none">
              Graph<span className="text-[#0F5132]">AML</span>
            </div>
            <div className="text-[11px] font-medium text-slate-400 mt-1 uppercase tracking-wider">
              Fintech Case Manager
            </div>
          </div>
        </div>

        {/* Navigation Menu */}
        <div className="p-4 space-y-1">
          <div className="px-3 py-2 text-[11px] font-semibold tracking-wider uppercase text-slate-400">
            Compliance Operations
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);

            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-[#0F5132]/10 text-[#0F5132] font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-[#0F5132]' : 'text-slate-400'}`} />
                {item.name}
              </Link>
            );
          })}
        </div>
      </div>

      {/* Organization Badge & Security Footer */}
      <div className="p-4 border-t border-gray-100 space-y-3">
        <div className="bg-[#F9F9F8] p-3 rounded-xl border border-gray-100">
          <div className="flex items-center gap-2 text-slate-700 font-medium text-xs">
            <Building2 className="w-3.5 h-3.5 text-[#0F5132]" />
            <span>Apex Financial Corp</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Unit: Tier-1 AML Investigation
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
          <span className="flex items-center gap-1">
            <Lock className="w-3 h-3 text-emerald-600" />
            256-bit Encrypted
          </span>
          <span>v1.0.0</span>
        </div>
      </div>
    </aside>
  );
}
