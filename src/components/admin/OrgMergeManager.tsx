import React, { useEffect, useState } from 'react';
import { useLiveRecords } from '../../hooks/useLiveRecords';
import { sortByLabel } from '../../lib/sort-alpha';
import { organizationService } from '../../services/organization-service';
import { auditService } from '../../services/audit-service';
import { Building2, GitMerge, Plus, CheckCircle2, AlertTriangle } from 'lucide-react';
import { Organization } from '../../types/database.types';

export const OrgMergeManager: React.FC = () => {
  const [organizations, setOrganizations] = useState(() => organizationService.getAllOrganizations());
  const [sourceOrgId, setSourceOrgId] = useState('');
  const [targetOrgId, setTargetOrgId] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const liveTick = useLiveRecords();

  useEffect(() => {
    setOrganizations(organizationService.getAllOrganizations());
  }, [liveTick]);

  // New Organization Modal State
  const [newOrgName, setNewOrgName] = useState('');
  const [newOrgIndustryId, setNewOrgIndustryId] = useState('');
  const [newOrgCountry, setNewOrgCountry] = useState('Bangladesh');

  const industries = organizationService.getAllIndustries();

  const handleMerge = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceOrgId || !targetOrgId || sourceOrgId === targetOrgId) {
      alert('Please select two distinct organizations to merge.');
      return;
    }

    const source = organizationService.getOrganizationById(sourceOrgId);
    const target = organizationService.getOrganizationById(targetOrgId);

    const res = organizationService.mergeOrganizations(sourceOrgId, targetOrgId);

    if (res.success) {
      auditService.logAction(
        'MERGE_ORGANIZATIONS',
        'organizations',
        targetOrgId,
        { targetName: target?.name, mergedSourceName: source?.name }
      );
      setFeedback(res.message);
      setSourceOrgId('');
      setTargetOrgId('');
      setOrganizations(organizationService.getAllOrganizations());
    }
  };

  const handleCreateOrg = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOrgName.trim() || !newOrgIndustryId) return;

    const slug = newOrgName.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');
    const created = organizationService.createOrganization({
      name: newOrgName.trim(),
      normalized_name: newOrgName.trim().toLowerCase(),
      slug,
      industry_id: newOrgIndustryId,
      headquarters_city: '',
      country: newOrgCountry.trim() || 'Bangladesh',
      is_active: true,
      is_verified: true
    });

    auditService.logAction('CREATE_ORGANIZATION', 'organizations', created.id, { name: created.name });
    setNewOrgName('');
    setOrganizations(organizationService.getAllOrganizations());
    setFeedback(`Created canonical organization: "${created.name}"`);
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 text-xs flex items-center justify-between">
          <span>{feedback}</span>
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-white">
            Dismiss
          </button>
        </div>
      )}

      {/* Organization Merge Tool */}
      <div className="p-6 rounded-2xl bg-slate-900/80 border border-slate-800">
        <div className="flex items-center gap-2 mb-2">
          <GitMerge className="w-5 h-5 text-emerald-400" />
          <h2 className="text-base font-bold text-white tracking-tight">
            Canonical Merge & De-Duplication Tool
          </h2>
        </div>
        <p className="text-xs text-slate-400 mb-6 leading-relaxed">
          Merge fragmented duplicate organizations (e.g. "Unilever BD" into "Unilever Bangladesh"). The system automatically re-routes all alumni career records and preserves the source name as an alias.
        </p>

        <form onSubmit={handleMerge} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Source Organization (Will be retired & mapped to alias)
            </label>
            <select
              value={sourceOrgId}
              onChange={(e) => setSourceOrgId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500/50"
            >
              <option value="">Select source company...</option>
              {sortByLabel(organizations, (o) => o.name).map(o => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Target Canonical Organization (Retained as official entity)
            </label>
            <select
              value={targetOrgId}
              onChange={(e) => setTargetOrgId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500/50"
            >
              <option value="">Select target canonical company...</option>
              {sortByLabel(organizations, (o) => o.name).map(o => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2 pt-2">
            <button
              type="submit"
              disabled={!sourceOrgId || !targetOrgId || sourceOrgId === targetOrgId}
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition-all disabled:opacity-40"
            >
              Merge Organizations & Update Career Timelines
            </button>
          </div>
        </form>
      </div>

      {/* Create Canonical Organization */}
      <div className="p-6 rounded-2xl bg-slate-900/80 border border-slate-800">
        <div className="flex items-center gap-2 mb-2">
          <Building2 className="w-5 h-5 text-blue-400" />
          <h2 className="text-base font-bold text-white tracking-tight">
            Register New Canonical Organization
          </h2>
        </div>
        <p className="text-xs text-slate-400 mb-4">
          Admins curate the official company directory to prevent free-text spelling variations.
        </p>

        <form onSubmit={handleCreateOrg} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Company Official Name</label>
            <input
              type="text"
              required
              value={newOrgName}
              onChange={(e) => setNewOrgName(e.target.value)}
              placeholder="e.g. Apex Footwear Limited"
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500/50"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Industry Sector *</label>
            <select
              required
              value={newOrgIndustryId}
              onChange={(e) => setNewOrgIndustryId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500/50"
            >
              <option value="" disabled>Select Industry</option>
              {sortByLabel(industries, (ind) => ind.name).map(ind => (
                <option key={ind.id} value={ind.id}>{ind.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">Country</label>
            <input
              type="text"
              value={newOrgCountry}
              onChange={(e) => setNewOrgCountry(e.target.value)}
              placeholder="e.g. Bangladesh"
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500/50"
            />
          </div>

          <div className="sm:col-span-3 pt-1">
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
            >
              + Add Organization
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
