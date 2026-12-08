import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Download,
  FileText,
  GraduationCap,
  Info,
  LogIn,
  Minus,
  MonitorSmartphone,
  RefreshCw,
  ScanSearch,
  Sparkles,
  UserPlus,
  Users,
  Wrench,
  Eye,
} from 'lucide-react';
import { usageAnalyticsService, UsageAnalytics } from '../../services/usage-analytics-service';
import { TOOLS } from '../tools/toolIdentity';

const RANGES = [
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
];

const BAR = '#22a565';
const BAR_SOFT = 'rgba(34,165,101,0.35)';

const cardClass = 'bg-[#0F0F11]/90 border border-slate-800 rounded-2xl backdrop-blur-xl p-4 sm:p-5';

const PAGE_LABELS: Record<string, string> = {
  home: 'Home',
  directory: 'Directory',
  alumni: 'Profiles',
  companies: 'Companies',
  batches: 'Batches',
  roles: 'Roles',
  analytics: 'Insights & world map',
  guidebook: 'Guidebook',
  update_profile: 'Edit profile',
  login: 'Login',
  claim: 'Sign up',
  alumni_link: 'Profile link',
  tools: 'Tools (all)',
  privacy: 'Privacy policy',
};

const ACTIONS: Array<{ id: string; label: string; icon: React.ElementType }> = [
  { id: 'ats_check', label: 'ATS checks run', icon: ScanSearch },
  { id: 'ats_ai', label: 'AI reviews given', icon: Sparkles },
  { id: 'cv_pdf', label: 'CV PDFs downloaded', icon: FileText },
  { id: 'cover_print', label: 'Cover pages downloaded', icon: Download },
];

const WEEKDAYS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

type DailyMetric = 'logins' | 'active_members' | 'visits' | 'tool_uses';
const DAILY_METRICS: Array<{ id: DailyMetric; label: string; unit: string }> = [
  { id: 'logins', label: 'Logins', unit: 'logins' },
  { id: 'active_members', label: 'Active members', unit: 'members' },
  { id: 'visits', label: 'Visits', unit: 'visits' },
  { id: 'tool_uses', label: 'Tool uses', unit: 'uses' },
];

const n = (value: number | null | undefined) => (value ?? 0).toLocaleString();
const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

function shortDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

function longDate(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function hourLabel(h: number): string {
  if (h === 0) return '12 am';
  if (h === 12) return '12 pm';
  return h < 12 ? `${h} am` : `${h - 12} pm`;
}

// ------------------------------------------------------------------ pieces

const Card: React.FC<{ title: string; note?: string; action?: React.ReactNode; className?: string; children: React.ReactNode }> = ({
  title,
  note,
  action,
  className = '',
  children,
}) => (
  <section className={`${cardClass} ${className}`}>
    <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
      <div className="min-w-0">
        <h3 className="font-display text-sm sm:text-base font-bold text-white">{title}</h3>
        {note && <p className="text-xs text-slate-400 mt-0.5">{note}</p>}
      </div>
      {action}
    </div>
    {children}
  </section>
);

const Delta: React.FC<{ now: number; before: number }> = ({ now, before }) => {
  if (!before && !now) return null;
  if (!before) return <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-brand-300"><ArrowUpRight className="w-3 h-3" />new</span>;
  const change = Math.round(((now - before) / before) * 100);
  if (change === 0) return <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-400"><Minus className="w-3 h-3" />same</span>;
  const up = change > 0;
  return (
    <span className={`inline-flex items-center gap-0.5 text-[11px] font-semibold ${up ? 'text-brand-300' : 'text-amber-300'}`}>
      {up ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
      {Math.abs(change)}%
    </span>
  );
};

const Kpi: React.FC<{ icon: React.ElementType; label: string; value: number | string; sub?: React.ReactNode; delta?: React.ReactNode }> = ({
  icon: Icon,
  label,
  value,
  sub,
  delta,
}) => (
  <div className={`${cardClass} !p-4 flex flex-col gap-2 min-w-0`}>
    <div className="flex items-center justify-between gap-2">
      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 min-w-0">
        <Icon className="w-3.5 h-3.5 shrink-0 text-brand-300" />
        <span className="truncate">{label}</span>
      </span>
      {delta}
    </div>
    <div className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight font-mono leading-none">{value}</div>
    {sub && <div className="text-[11px] text-slate-400 leading-snug">{sub}</div>}
  </div>
);

/** Vertical bars with a hover readout. One series, one color. */
const Columns: React.FC<{
  data: Array<{ key: string; label: string; value: number; tip: string }>;
  height?: number;
  labelEvery?: number;
}> = ({ data, height = 160, labelEvery = 1 }) => {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const active = hover !== null ? data[hover] : null;
  return (
    <div>
      <div className="h-5 mb-1 text-xs text-slate-300 font-medium" aria-live="polite">
        {active ? active.tip : <span className="text-slate-500">Tap or point at a bar for its number</span>}
      </div>
      <div className="relative" style={{ height }} onMouseLeave={() => setHover(null)}>
        {/* Gridlines: top and middle */}
        <div className="absolute inset-x-0 top-0 border-t border-dashed border-slate-800" />
        <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-slate-800/70" />
        <span className="absolute -top-2 right-0 text-[10px] text-slate-500 bg-[#0F0F11] pl-1">{n(max)}</span>
        <div className="absolute inset-0 flex items-end gap-[2px]">
          {data.map((d, i) => {
            const h = d.value > 0 ? Math.max(3, (d.value / max) * height) : 1;
            return (
              <button
                key={d.key}
                type="button"
                className="flex-1 h-full flex items-end cursor-pointer min-w-0 bg-transparent border-0 p-0"
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onClick={() => setHover(i)}
                aria-label={d.tip}
              >
                <span
                  className="w-full rounded-t-[4px] transition-colors"
                  style={{ height: h, background: d.value > 0 ? (hover === i ? '#4ade80' : BAR) : '#27272a' }}
                />
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex gap-[2px] mt-1.5 border-t border-slate-800 pt-1.5">
        {data.map((d, i) => (
          <span key={d.key} className="flex-1 min-w-0 text-center text-[10px] text-slate-500 whitespace-nowrap overflow-visible">
            {i % labelEvery === 0 ? d.label : ''}
          </span>
        ))}
      </div>
    </div>
  );
};

/** Horizontal bar rows: label, bar, number and a side note. */
const Rows: React.FC<{
  rows: Array<{ key: string; label: React.ReactNode; value: number; note?: string; soft?: number }>;
  unit: string;
  empty: string;
}> = ({ rows, unit, empty }) => {
  const max = Math.max(1, ...rows.map((r) => Math.max(r.value, r.soft ?? 0)));
  if (rows.every((r) => r.value === 0 && !r.soft)) return <p className="text-sm text-slate-500">{empty}</p>;
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.key} title={`${n(r.value)} ${unit}${r.note ? ` · ${r.note}` : ''}`}>
          <div className="flex items-baseline justify-between gap-3 mb-1">
            <span className="text-xs sm:text-sm text-slate-200 truncate min-w-0">{r.label}</span>
            <span className="shrink-0 text-right">
              {r.note && <span className="text-[10px] sm:text-[11px] text-slate-500 mr-2">{r.note}</span>}
              <span className="text-sm font-bold text-white font-mono">{n(r.value)}</span>
            </span>
          </div>
          <span className="relative block h-2 rounded-full bg-slate-800/70 overflow-hidden">
            {r.soft !== undefined && (
              <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${(r.soft / max) * 100}%`, background: BAR_SOFT }} />
            )}
            <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: BAR }} />
          </span>
        </li>
      ))}
    </ul>
  );
};

const Split: React.FC<{ parts: Array<{ label: string; value: number; color: string }> }> = ({ parts }) => {
  const total = parts.reduce((s, p) => s + p.value, 0);
  if (!total) return <p className="text-sm text-slate-500">No visits counted yet.</p>;
  return (
    <div>
      <div className="flex h-3 rounded-full overflow-hidden gap-[2px] bg-[#0F0F11]">
        {parts.filter((p) => p.value > 0).map((p) => (
          <span key={p.label} style={{ width: `${(p.value / total) * 100}%`, background: p.color }} title={`${p.label}: ${n(p.value)}`} />
        ))}
      </div>
      <ul className="mt-3 grid grid-cols-3 gap-2">
        {parts.map((p) => (
          <li key={p.label} className="min-w-0">
            <span className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ background: p.color }} />
              {p.label}
            </span>
            <span className="text-sm font-bold text-white font-mono">{pct(p.value, total)}%</span>
            <span className="text-[11px] text-slate-500"> · {n(p.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

const Stat: React.FC<{ label: string; value: React.ReactNode; note?: string }> = ({ label, value, note }) => (
  <div className="rounded-xl bg-slate-900/50 border border-slate-800/80 p-3 min-w-0">
    <div className="text-lg font-extrabold text-white font-mono leading-tight">{value}</div>
    <div className="text-[11px] text-slate-300 mt-0.5">{label}</div>
    {note && <div className="text-[10px] text-slate-500 mt-0.5">{note}</div>}
  </div>
);

// -------------------------------------------------------------------- view

export const AdminAnalyticsView: React.FC = () => {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<UsageAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [metric, setMetric] = useState<DailyMetric>('logins');

  const load = useCallback(async (range: number) => {
    setLoading(true);
    setError('');
    try {
      setData(await usageAnalyticsService.get(range));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load analytics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(days);
  }, [days, load]);

  const daily = useMemo(() => {
    if (!data) return [];
    const unit = DAILY_METRICS.find((m) => m.id === metric)?.unit || '';
    return data.daily.map((d) => ({
      key: d.date,
      label: shortDate(d.date),
      value: d[metric],
      tip: `${shortDate(d.date)}: ${n(d[metric])} ${unit}${metric === 'logins' ? ` by ${n(d.login_members)} member${d.login_members === 1 ? '' : 's'}` : ''}`,
    }));
  }, [data, metric]);

  const rangeStart = data?.daily[0]?.date;
  const pagesSince = data?.page_tracking_since;
  const partialRange = !!(pagesSince && rangeStart && pagesSince.slice(0, 10) > rangeStart);

  return (
    <div className="space-y-5">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Time range" className="inline-flex rounded-full bg-slate-900/80 border border-slate-800 p-1">
          {RANGES.map((r) => (
            <button
              key={r.days}
              type="button"
              role="tab"
              aria-selected={days === r.days}
              onClick={() => setDays(r.days)}
              className={`px-3.5 sm:px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors ${
                days === r.days ? 'bg-[#157F4A] text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden sm:inline text-[11px] text-slate-500">Bangladesh time · counts only, no names</span>
          <button
            type="button"
            onClick={() => void load(days)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-800 text-xs font-semibold text-slate-300 hover:text-white hover:border-slate-700 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {error && <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}

      {!data && loading && <div className="min-h-[40vh]" role="status" aria-label="Loading" />}

      {data && (
        <>
          {partialRange && (
            <div className="flex items-start gap-2 rounded-xl border border-sky-500/25 bg-sky-500/10 px-4 py-3 text-xs text-sky-100">
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Visits, pages and tool counts started on {longDate(pagesSince)}. Logins go back to {longDate(data.tracking_since)}.
                Earlier days show logins only.
              </span>
            </div>
          )}

          {/* Headline numbers */}
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
            <Kpi
              icon={LogIn}
              label="Logins"
              value={n(data.kpis.logins)}
              sub={`${n(data.kpis.login_members)} members logged in`}
              delta={<Delta now={data.kpis.logins} before={data.kpis.logins_prev} />}
            />
            <Kpi
              icon={Users}
              label="Active"
              value={n(data.kpis.active_members)}
              sub={`${n(data.kpis.returning_members)} returning · ${n(data.kpis.new_members)} first time`}
              delta={<Delta now={data.kpis.active_members} before={data.kpis.active_members_prev} />}
            />
            <Kpi
              icon={Sparkles}
              label="Day / 7d / 30d"
              value={`${n(data.kpis.dau)} / ${n(data.kpis.wau)} / ${n(data.kpis.mau)}`}
              sub={`Members active. ${pct(data.kpis.mau, data.members.total)}% of members this month`}
            />
            <Kpi
              icon={Eye}
              label="Visits"
              value={n(data.kpis.visits)}
              sub={`${n(data.kpis.guest_visitors)} logged-out visitors`}
              delta={<Delta now={data.kpis.visits} before={data.kpis.visits_prev} />}
            />
            <Kpi
              icon={Wrench}
              label="Tool uses"
              value={n(data.kpis.tool_uses)}
              sub="Tools opened plus downloads and checks"
              delta={<Delta now={data.kpis.tool_uses} before={data.kpis.tool_uses_prev} />}
            />
            <Kpi
              icon={UserPlus}
              label="New sign-ups"
              value={n(data.kpis.signups)}
              sub={`${n(data.members.total)} members in all`}
            />
          </div>

          {/* Day by day */}
          <Card
            title="Day by day"
            note={`Last ${data.days} days, ending ${shortDate(data.today)}`}
            action={
              <div className="flex flex-wrap gap-1.5">
                {DAILY_METRICS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMetric(m.id)}
                    aria-pressed={metric === m.id}
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold border cursor-pointer ${
                      metric === m.id ? 'bg-brand-500/15 border-brand-500/50 text-white' : 'border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            }
          >
            <Columns data={daily} height={170} labelEvery={data.days <= 7 ? 1 : data.days <= 30 ? 7 : 15} />
          </Card>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {/* Features */}
            <Card title="Which tools are used" note="Times opened. Light bar = the period before, for comparison.">
              <Rows
                unit="opens"
                empty="No tool opened in this period yet."
                rows={data.tools.map((t) => {
                  const tool = TOOLS.find((x) => x.id === t.name);
                  const Icon = tool?.icon || Wrench;
                  return {
                    key: t.name,
                    label: (
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: tool?.accent }} aria-hidden="true" />
                        <span className="truncate">{tool?.label || t.name}</span>
                      </span>
                    ),
                    value: t.opens,
                    soft: t.prev_opens,
                    note: `${n(t.members)} member${t.members === 1 ? '' : 's'}${t.repeat_members ? ` · ${n(t.repeat_members)} came back` : ''}`,
                  };
                })}
              />
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-5">
                {ACTIONS.map((a) => (
                  <Stat key={a.id} label={a.label} value={n(data.actions[a.id])} />
                ))}
              </div>
            </Card>

            {/* Batches */}
            <Card title="Logins by batch" note="Most logins first. Light bar = members in the batch.">
              <Rows
                unit="logins"
                empty="No logins in this period yet."
                rows={data.batches
                  .filter((b) => b.logins > 0 || b.active_members > 0)
                  .slice(0, 12)
                  .map((b) => ({
                    key: b.name,
                    label: (
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <GraduationCap className="w-3.5 h-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                        <span className="truncate">{b.name}</span>
                      </span>
                    ),
                    value: b.logins,
                    soft: b.members,
                    note: `${n(b.login_members)} of ${n(b.members)} members (${pct(b.login_members, b.members)}%)`,
                  }))}
              />
              {data.batches.some((b) => b.logins === 0 && b.active_members === 0) && (
                <p className="text-[11px] text-slate-500 mt-3">
                  No logins yet from {data.batches.filter((b) => b.logins === 0 && b.active_members === 0).map((b) => b.name).join(', ')}.
                </p>
              )}
            </Card>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
            <Card title="Busiest hours" note="Logins, visits and tool use by hour" className="xl:col-span-2">
              <Columns
                height={120}
                labelEvery={3}
                data={data.hours.map((v, h) => ({ key: String(h), label: hourLabel(h), value: v, tip: `${hourLabel(h)}–${hourLabel((h + 1) % 24)}: ${n(v)}` }))}
              />
            </Card>
            <Card title="Busiest days" note="Same counts by day of the week">
              <Columns
                height={120}
                data={data.weekdays.map((v, i) => ({ key: WEEKDAYS[i], label: WEEKDAYS[i], value: v, tip: `${WEEKDAYS[i]}: ${n(v)}` }))}
              />
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <Card title="Devices" note="Share of visits">
              <Split
                parts={[
                  { label: 'Phone', value: data.devices.phone, color: '#22a565' },
                  { label: 'Desktop', value: data.devices.desktop, color: '#3b82f6' },
                  { label: 'Tablet', value: data.devices.tablet, color: '#a78bfa' },
                ]}
              />
              <div className="grid grid-cols-2 gap-2 mt-4">
                <Stat label="Opened as the app" value={`${pct(data.devices.app, data.devices.app + data.devices.browser)}%`} note={`${n(data.devices.app)} visits`} />
                <Stat label="App installs" value={n(data.kpis.installs)} note={`${n(data.members.app_users)} members have used the app`} />
              </div>
            </Card>

            <Card title="Member journey" note="All time, out of every member">
              <Rows
                unit="members"
                empty="No members yet."
                rows={[
                  { key: 'total', label: 'Members', value: data.members.total },
                  { key: 'login', label: 'Logged in', value: data.members.ever_logged_in, note: `${pct(data.members.ever_logged_in, data.members.total)}%` },
                  { key: 'tool', label: 'Used a tool', value: data.members.used_a_tool, note: `${pct(data.members.used_a_tool, data.members.total)}%` },
                  { key: 'two', label: 'Used 2+ tools', value: data.members.used_two_tools, note: `${pct(data.members.used_two_tools, data.members.total)}%` },
                ]}
              />
              <div className="grid grid-cols-2 gap-2 mt-4">
                <Stat label="Set a password" value={n(data.members.password_set)} note={`${pct(data.members.password_set, data.members.total)}% of members`} />
                <Stat label="Still use mobile number" value={n(Math.max(0, data.members.total - data.members.password_set))} note="Can log in, no password yet" />
              </div>
            </Card>

            <Card title="Members helping members" note={`Last ${data.days} days`}>
              <div className="grid grid-cols-2 gap-2">
                <Stat label="Asks sent" value={n(data.community.asks_sent)} note={`${n(data.community.cv_reviews_sent)} were CV reviews`} />
                <Stat
                  label="Answered"
                  value={`${pct(data.community.asks_answered, data.community.asks_sent)}%`}
                  note={data.community.median_reply_hours != null ? `Typical reply in ${data.community.median_reply_hours} h` : `${n(data.community.asks_answered)} answered`}
                />
                <Stat label="Waiting for a reply" value={n(data.community.asks_pending)} note="All time" />
                <Stat label="Opportunities posted" value={n(data.community.opportunities_posted)} note={`${n(data.community.opportunities_open)} open now`} />
                <Stat label="Trackers made" value={n(data.community.trackers_created)} note={`${n(data.community.tracker_items_added)} items added`} />
                <Stat label="Corrections sent" value={n(data.community.corrections_sent)} />
              </div>
            </Card>
          </div>

          <Card title="Most opened pages" note="Page names only, never which profile or search">
            <Rows
              unit="views"
              empty="No page views counted yet."
              rows={data.pages.map((p) => ({ key: p.name, label: PAGE_LABELS[p.name] || p.name, value: p.views }))}
            />
          </Card>

          <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <MonitorSmartphone className="w-3.5 h-3.5" />
            Counts only. No names, CV text, job posts or messages are stored for analytics, and counts older than 13 months are removed.
          </p>
        </>
      )}
    </div>
  );
};
