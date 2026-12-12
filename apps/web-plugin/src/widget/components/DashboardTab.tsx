import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bell,
  BookOpenCheck,
  CalendarCheck,
  CircleHelp,
  Clock3,
  GraduationCap,
  Search,
  Sparkles,
  TicketCheck,
} from 'lucide-react';
import { Circular, LeaveRequest, User } from '@jit-campus/shared';
import { PortalAllValuesResponse, WidgetApiClient } from '../api';

type DashboardTabKey = 'PROFILE' | 'ACADEMICS' | 'CIRCULARS' | 'LEAVE_OD' | 'HELPDESK' | 'MARGIN';

interface DashboardTabProps {
  api: WidgetApiClient;
  user: User;
  onNavigate: (tab: DashboardTabKey) => void;
}

const quickLinks: Array<{
  tab: DashboardTabKey;
  label: string;
  description: string;
  icon: React.ReactNode;
}> = [
  { tab: 'ACADEMICS', label: 'Academics', description: 'CIA, SEA and exams', icon: <GraduationCap size={17} /> },
  { tab: 'MARGIN', label: 'Attendance', description: 'Eligibility and margin', icon: <BookOpenCheck size={17} /> },
  { tab: 'LEAVE_OD', label: 'Leave / OD', description: 'Apply or review requests', icon: <CalendarCheck size={17} /> },
  { tab: 'HELPDESK', label: 'Help desk', description: 'View or raise a case', icon: <CircleHelp size={17} /> },
];

function initials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'J';
}

function displayDate(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export const DashboardTab: React.FC<DashboardTabProps> = ({ api, user, onNavigate }) => {
  const [overview, setOverview] = useState<PortalAllValuesResponse | null>(null);
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [tickets, setTickets] = useState<Array<{ id: string; status: string }>>([]);
  const [noticeQuery, setNoticeQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.allSettled([api.getAllValues(), api.getLeaves(), api.getTickets()]).then((results) => {
      if (!active) return;
      const nextErrors: string[] = [];
      if (results[0].status === 'fulfilled') setOverview(results[0].value);
      else nextErrors.push('Portal overview is unavailable. Sync your portal data to refresh it.');
      if (results[1].status === 'fulfilled') setLeaves(results[1].value);
      else nextErrors.push('Leave summary could not be loaded.');
      if (results[2].status === 'fulfilled') setTickets(results[2].value);
      else nextErrors.push('Help desk summary could not be loaded.');
      setErrors(nextErrors);
      setLoading(false);
    });
    return () => { active = false; };
  }, [api]);

  const attendance = overview?.attendance;
  const profile = overview?.profile;
  const circulars = overview?.circulars ?? [];
  const attendancePct = Math.max(0, Math.min(100, attendance?.overallPercentage ?? 0));
  const isApprover = user.role === 'HOD' || user.role === 'ADMIN';
  const pendingLeaves = leaves.filter((leave) =>
    isApprover
      ? (user.role === 'HOD' ? leave.status === 'PENDING_HOD' : leave.status === 'PENDING_ADMIN')
      : leave.status === 'PENDING_HOD' || leave.status === 'PENDING_ADMIN'
  ).length;
  const openTickets = tickets.filter((ticket) => ticket.status !== 'RESOLVED').length;

  const recentNotices = useMemo(() => {
    const query = noticeQuery.trim().toLowerCase();
    return [...circulars]
      .filter((item: Circular) => !query || `${item.title} ${item.content} ${item.department}`.toLowerCase().includes(query))
      .sort((a: Circular, b: Circular) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''))
      .slice(0, 4);
  }, [circulars, noticeQuery]);

  const name = profile?.fullName || user.name || user.rollNumber;
  const department = profile?.department || user.department || 'Department not synced';

  return (
    <div className="jit-dashboard">
      {errors.map((message) => <div className="jit-error" key={message}>{message}</div>)}

      <section className="jit-dashboard-hero">
        <div className="jit-dashboard-hero-copy">
          <span className="jit-dashboard-eyebrow"><Sparkles size={13} /> JIT CAMPUS OVERVIEW</span>
          <h2>Vanakkam, {name.split(/\s+/)[0]}!</h2>
          <p>{department} <span aria-hidden="true">·</span> {user.role} <span aria-hidden="true">·</span> {user.rollNumber}</p>
        </div>
        <div className="jit-dashboard-avatar" aria-label={`Profile for ${name}`}>{initials(name)}</div>
      </section>

      <section className="jit-dashboard-stats" aria-label="Campus summary">
        <article className="jit-dashboard-stat jit-dashboard-stat-attendance">
          <div className="jit-dashboard-stat-top"><span>Attendance</span><BookOpenCheck size={16} /></div>
          <strong>{loading ? '—' : attendance ? `${attendancePct}%` : '—'}</strong>
          <div className="jit-dashboard-meter"><span style={{ width: `${attendancePct}%` }} /></div>
          <small>{attendance ? `${attendance.overallAttended} of ${attendance.overallTotal} classes attended` : 'Sync portal data to view'}</small>
        </article>
        <article className="jit-dashboard-stat">
          <div className="jit-dashboard-stat-top"><span>{isApprover ? 'Needs review' : 'Leave / OD'}</span><CalendarCheck size={16} /></div>
          <strong>{loading ? '—' : pendingLeaves}</strong>
          <small>{isApprover ? 'Requests in your approval queue' : 'Requests waiting for approval'}</small>
        </article>
        <article className="jit-dashboard-stat">
          <div className="jit-dashboard-stat-top"><span>Open cases</span><TicketCheck size={16} /></div>
          <strong>{loading ? '—' : openTickets}</strong>
          <small>Help desk tickets in progress</small>
        </article>
        <article className="jit-dashboard-stat">
          <div className="jit-dashboard-stat-top"><span>Notices</span><Bell size={16} /></div>
          <strong>{loading ? '—' : circulars.length}</strong>
          <small>Available portal notices</small>
        </article>
      </section>

      <section className="jit-dashboard-section">
        <div className="jit-dashboard-section-title"><div><h3>Quick actions</h3><p>Jump back into your campus tools</p></div></div>
        <div className="jit-dashboard-actions">
          {quickLinks.map((action) => (
            <button className="jit-dashboard-action" type="button" key={action.tab} onClick={() => onNavigate(action.tab)}>
              <span className="jit-dashboard-action-icon">{action.icon}</span>
              <span className="jit-dashboard-action-copy"><strong>{action.label}</strong><small>{action.description}</small></span>
              <ArrowUpRight size={15} />
            </button>
          ))}
        </div>
      </section>

      <section className="jit-dashboard-section">
        <div className="jit-dashboard-section-title">
          <div><h3>Subject attendance</h3><p>{attendance?.subjects.length ? `Semester ${attendance.semester} · ${attendance.subjects.length} subjects` : 'Synced attendance by subject'}</p></div>
          <button type="button" className="jit-dashboard-link" onClick={() => onNavigate('MARGIN')}>View all <ArrowUpRight size={13} /></button>
        </div>
        {attendance?.subjects.length ? (
          <div className="jit-dashboard-subjects">
            {attendance.subjects.slice(0, 5).map((subject) => (
              <div className="jit-dashboard-subject" key={subject.subjectCode}>
                <div className="jit-dashboard-subject-label"><span><strong>{subject.subjectCode}</strong> {subject.subjectName}</span><strong>{subject.percentage}%</strong></div>
                <div className="jit-dashboard-subject-track"><span className={subject.percentage < 75 ? 'is-low' : ''} style={{ width: `${Math.max(0, Math.min(100, subject.percentage))}%` }} /></div>
              </div>
            ))}
          </div>
        ) : <div className="jit-dashboard-empty">{loading ? 'Loading attendance…' : 'No attendance data yet. Use Sync in the top bar after signing into the college portal.'}</div>}
      </section>

      <section className="jit-dashboard-section">
        <div className="jit-dashboard-section-title">
          <div><h3>Latest notices</h3><p>Updates from your college portal</p></div>
          <button type="button" className="jit-dashboard-link" onClick={() => onNavigate('CIRCULARS')}>All notices <ArrowUpRight size={13} /></button>
        </div>
        <label className="jit-dashboard-search"><Search size={15} /><input aria-label="Search notices" placeholder="Search notices" value={noticeQuery} onChange={(event) => setNoticeQuery(event.target.value)} /></label>
        {recentNotices.length ? (
          <div className="jit-dashboard-notices">
            {recentNotices.map((notice) => (
              <button type="button" className="jit-dashboard-notice" key={notice.id} onClick={() => onNavigate('CIRCULARS')}>
                <span className="jit-dashboard-notice-mark"><Bell size={15} /></span>
                <span className="jit-dashboard-notice-copy"><strong>{notice.title}</strong><small>{notice.department} · {notice.issuedBy}</small></span>
                <span className="jit-dashboard-notice-date">{displayDate(notice.publishedAt)} <ArrowUpRight size={13} /></span>
              </button>
            ))}
          </div>
        ) : <div className="jit-dashboard-empty">{loading ? 'Loading notices…' : noticeQuery ? 'No notices match your search.' : 'No portal notices have been synced yet.'}</div>}
      </section>

      <div className="jit-dashboard-footnote"><Clock3 size={13} /> Dashboard data comes from your signed-in portal account and refreshes when you sync.</div>
    </div>
  );
};

