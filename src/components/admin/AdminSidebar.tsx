import React from 'react';
import { 
  Landmark, 
  LayoutDashboard, 
  Users, 
  Building2, 
  GraduationCap, 
  FileText, 
  LogOut,
  ArrowLeft,
  Database,
  ClipboardList,
  Upload,
  Layers
} from 'lucide-react';

export type AdminTab = 'dashboard' | 'people' | 'companies' | 'catalog' | 'batches' | 'submissions' | 'roster' | 'activities' | 'database';

interface AdminSidebarProps {
  currentTab: AdminTab;
  onSelectTab: (tab: AdminTab) => void;
  onLogout: () => void;
  onBackToPublic: () => void;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  currentTab,
  onSelectTab,
  onLogout,
  onBackToPublic
}) => {
  const navItems = [
    { id: 'dashboard' as AdminTab, label: 'Dashboard', icon: LayoutDashboard },
    { id: 'people' as AdminTab, label: 'People', icon: Users },
    { id: 'companies' as AdminTab, label: 'Companies', icon: Building2 },
    { id: 'catalog' as AdminTab, label: 'Sectors & Roles', icon: Layers },
    { id: 'batches' as AdminTab, label: 'Batches', icon: GraduationCap },
    { id: 'submissions' as AdminTab, label: 'Submissions', icon: ClipboardList },
    { id: 'roster' as AdminTab, label: 'Student IDs', icon: Upload },
    { id: 'activities' as AdminTab, label: 'Activities', icon: FileText },
    { id: 'database' as AdminTab, label: 'Database & Supabase', icon: Database }
  ];

  return (
    <aside className="w-64 bg-[#050A18]/95 border-r border-slate-800/80 flex flex-col justify-between p-5 min-h-screen flex-shrink-0 z-30">
      <div>
        {/* Institutional Brand */}
        <div 
          onClick={onBackToPublic}
          className="flex items-center gap-3 cursor-pointer group mb-8 pl-1 select-none"
          title="Return to Public Alumni Network"
        >
          <div className="w-9 h-9 rounded-lg bg-blue-600/15 border border-blue-500/30 flex items-center justify-center text-white transition-transform group-hover:scale-105">
            <Landmark className="w-5 h-5 text-white stroke-[1.75]" />
          </div>
          <div>
            <div className="font-extrabold text-white tracking-wider text-sm leading-tight">
              IBA RU
            </div>
            <p className="text-[9px] text-slate-400 font-mono tracking-[0.2em] uppercase font-semibold">
              Alumni Network
            </p>
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;

            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#0066FF] text-white shadow-lg shadow-blue-600/25'
                    : 'text-slate-400 hover:text-white hover:bg-slate-900/60'
                }`}
              >
                <Icon className={`w-4 h-4 stroke-[2] ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Actions: Log out & Return */}
      <div className="space-y-2 pt-6 border-t border-slate-800/80">
        <button
          onClick={onBackToPublic}
          className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-900/60 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Public Directory</span>
        </button>

        <button
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-medium text-slate-400 hover:text-red-300 hover:bg-red-500/10 transition-colors cursor-pointer group"
        >
          <LogOut className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
          <span>Log out</span>
        </button>
      </div>
    </aside>
  );
};
