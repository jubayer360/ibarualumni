import React from 'react';
import { Calculator, ListChecks, MessageCircleQuestion, Briefcase, FileText, ScanSearch, BookOpen } from 'lucide-react';

/**
 * Each member tool's identity: name, one-line promise, icon and accent color.
 * The mark (icon on a tinted tile in the tool's color) and the accent are used
 * the same way on /tools, the home page and each tool's own page, so a tool is
 * recognisable anywhere. Change a tool's look here only.
 */

export type ToolId = 'cgpa' | 'trackers' | 'ask' | 'opportunities' | 'cv' | 'ats' | 'cover';

export interface ToolIdentity {
  id: ToolId;
  label: string;
  blurb: string;
  icon: React.ElementType;
  /** Accent color (hex), readable on the site's dark background. */
  accent: string;
}

export const TOOLS: ToolIdentity[] = [
  { id: 'cgpa', label: 'CGPA planner', blurb: 'See the GPA you need each semester to hit your target.', icon: Calculator, accent: '#818cf8' },
  { id: 'trackers', label: 'Trackers', blurb: 'Exam weeks, internship and job applications, goals.', icon: ListChecks, accent: '#fbbf24' },
  { id: 'ask', label: 'Ask an alumnus', blurb: 'Request career advice or a CV review from alumni.', icon: MessageCircleQuestion, accent: '#2dd4bf' },
  { id: 'opportunities', label: 'Opportunities', blurb: 'Jobs and internships shared by alumni.', icon: Briefcase, accent: '#38bdf8' },
  { id: 'cv', label: 'CV builder', blurb: 'An ATS-friendly CV, ready to save as PDF.', icon: FileText, accent: '#fb7185' },
  { id: 'ats', label: 'ATS checker', blurb: 'Match your CV against a job description.', icon: ScanSearch, accent: '#c084fc' },
  { id: 'cover', label: 'Cover page', blurb: 'Report and assignment cover pages in a minute.', icon: BookOpen, accent: '#4ade80' },
];

export function toolById(id: ToolId): ToolIdentity {
  return TOOLS.find((t) => t.id === id) as ToolIdentity;
}

/** The tool's mark: its icon in its color on a softly tinted, bordered tile. */
export const ToolMark: React.FC<{ tool: ToolIdentity | ToolId; size?: 'sm' | 'md' | 'lg'; className?: string }> = ({ tool, size = 'md', className = '' }) => {
  const t = typeof tool === 'string' ? toolById(tool) : tool;
  const Icon = t.icon;
  const box = size === 'lg' ? 'w-14 h-14 rounded-2xl' : size === 'sm' ? 'w-7 h-7 rounded-lg' : 'w-11 h-11 rounded-xl';
  // Display comes from className when it sets one (e.g. "hidden sm:inline-flex"), so the two never clash.
  const display = /(^|\s|:)(hidden|flex|inline-flex)(\s|$)/.test(className) ? '' : 'inline-flex';
  const icon = size === 'lg' ? 'w-7 h-7' : size === 'sm' ? 'w-3.5 h-3.5' : 'w-5 h-5';
  return (
    <span
      aria-hidden="true"
      className={`${box} shrink-0 ${display} items-center justify-center border ${className}`}
      style={{
        color: t.accent,
        background: `linear-gradient(145deg, ${t.accent}33, ${t.accent}0d)`,
        borderColor: `${t.accent}55`,
        boxShadow: size === 'lg' ? `0 8px 28px -10px ${t.accent}80` : undefined,
      }}
    >
      <Icon className={icon} strokeWidth={2.2} />
    </span>
  );
};
