import { AppIcon } from '../icons/AppIcon';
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

/** The tool's mark: its glossy app icon (see icons/appIconSvgs.ts). */
export const ToolMark: React.FC<{ tool: ToolIdentity | ToolId; size?: 'sm' | 'md' | 'lg'; className?: string }> = ({ tool, size = 'md', className = '' }) => {
  const t = typeof tool === 'string' ? toolById(tool) : tool;
  const box = size === 'lg' ? 'w-16 h-16' : size === 'sm' ? 'w-8 h-8' : 'w-12 h-12';
  // Display comes from className when it sets one (e.g. "hidden sm:inline-flex").
  const display = /(^|\s|:)(hidden|flex|inline-flex|inline-block)(\s|$)/.test(className) ? '' : 'inline-block';
  return <AppIcon id={t.id} className={`${box} ${display} ${className}`} />;
};
