import React, { useState } from 'react';
import { Search, ShieldAlert } from 'lucide-react';
import { WorkspaceTab } from '../types/township';

interface TopNavBarProps {
  activeTab: WorkspaceTab;
  onChangeTab: (tab: WorkspaceTab) => void;
  onSearchPlot: (query: string) => void;
  onOpenDisclaimer: () => void;
}

const NAV_TABS: { id: WorkspaceTab; label: string }[] = [
  { id: 'township3d', label: '3D Township' },
  { id: 'financials', label: 'Financials' },
  { id: 'plots', label: 'Plots Table' },
  { id: 'phases', label: 'Phases' },
  { id: 'location', label: 'Location & Access' },
  { id: 'reports', label: 'Reports & Audit' },
];

export const TopNavBar: React.FC<TopNavBarProps> = ({
  activeTab,
  onChangeTab,
  onSearchPlot,
  onOpenDisclaimer,
}) => {
  const [searchValue, setSearchValue] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchValue.trim()) return;
    onSearchPlot(searchValue.trim());
  };

  return (
    <header className="relative z-30 flex items-center justify-between gap-4 px-4 lg:px-6 h-14 bg-[#051822]/95 border-b border-teal-400/20 shrink-0">
      {/* Zone 1: Brand Title */}
      <button
        type="button"
        onClick={() => onChangeTab('township3d')}
        className="flex items-center gap-2 text-left whitespace-nowrap shrink-0 group"
      >
        <span className="text-base lg:text-lg font-semibold tracking-tight text-slate-100 group-hover:text-teal-300 transition-colors">
          Samrudhi Nagar
        </span>
        <span className="hidden xl:inline text-xs font-medium text-teal-300/80">
          · HoloPlan Jalgaon (Preliminary)
        </span>
      </button>

      {/* Zone 2: Navigation Links */}
      <nav
        aria-label="Workspace views"
        className="flex items-center gap-1 lg:gap-3 overflow-x-auto no-scrollbar py-1"
      >
        {NAV_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              className={`px-2.5 py-1.5 text-xs lg:text-sm font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                isActive
                  ? 'text-cyan-300 bg-cyan-500/15 border border-cyan-400/35'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/70 border border-transparent'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Quick Plot Search & Disclaimer */}
      <div className="flex items-center gap-2 shrink-0">
        <form onSubmit={handleSubmit} className="hidden sm:flex items-center relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
          <input
            type="text"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder="Find plot (e.g. 024)"
            aria-label="Search plot number"
            className="w-36 lg:w-44 pl-8 pr-2.5 py-1.5 text-xs bg-slate-900/90 border border-slate-700/80 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
          />
        </form>
        <button
          type="button"
          onClick={onOpenDisclaimer}
          title="Preliminary Planning & Legal Disclaimers"
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-400/30 rounded-md whitespace-nowrap shrink-0 transition-colors"
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Preliminary Notice</span>
        </button>
      </div>
    </header>
  );
};
