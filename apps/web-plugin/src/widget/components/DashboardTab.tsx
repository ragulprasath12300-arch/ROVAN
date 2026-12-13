import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bell,
  BookOpenCheck,
  CalendarCheck,
  CircleHelp,
  CreditCard,
  GraduationCap,
  Sparkles,
  TicketCheck,
} from 'lucide-react';
import { Circular, CircularAudience, DEPARTMENTS, HelpDeskTicket, LeaveRequest, User } from '@jit-campus/shared';
import { PortalAllValuesResponse, WidgetApiClient } from '../api';

type DashboardTabKey = 'PROFILE' | 'MARKS' | 'CIRCULARS' | 'LEAVE_OD' | 'HELPDESK' | 'MARGIN';

type DashboardActivity = { id: string; title: string; detail: string; timestamp: string | null; kind: 'notice' | 'leave' | 'ticket' };

interface DashboardTabProps {
  api: WidgetApiClient;
  user: User;
  onNavigate: (tab: DashboardTabKey) => void;
  searchQuery?: string;
}

const quickLinks: Array<{
  tab: DashboardTabKey;
  label: string;
  description: string;
  icon: React.ReactNode;
}> = [
  { tab: 'MARKS', label: 'Academics', description: 'CIA, SEA and exams', icon: <GraduationCap size={17} /> },
  { tab: 'MARGIN', label: 'Attendance', description: 'Eligibility and margin', icon: <BookOpenCheck size={17} /> },
  { tab: 'LEAVE_OD', label: 'Leave / OD', description: 'Apply or review requests', icon: <CalendarCheck size={17} /> },
  { tab: 'HELPDESK', label: 'Help desk', description: 'View or raise a case', icon: <CircleHelp size={17} /> },
];

function initials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'J';
}

function displayDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export const DashboardTab: React.FC<DashboardTabProps> = ({ api, user, onNavigate, searchQuery = '' }) => {
  const [overview, setOverview] = useState<PortalAllValuesResponse | null>(null);
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [tickets, setTickets] = useState<HelpDeskTicket[]>([]);
  const [departmentCirculars, setDepartmentCirculars] = useState<Circular[]>([]);
  const [departmentFilter, setDepartmentFilter] = useState<CircularAudience>(user.department ?? 'ALL');
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);
  const [loaded, setLoaded] = useState({ overview: false, leaves: false, tickets: false, circulars: false });

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.allSettled([
      api.getAllValues(),
      api.getLeaves(),
      api.getTickets(),
      api.getCirculars(user.department ?? 'ALL'),
    ]).then((results) => {
      if (!active) return;
      const nextErrors: string[] = [];
      setLoaded({
        overview: results[0].status === 'fulfilled',
        leaves: results[1].status === 'fulfilled',
        tickets: results[2].status === 'fulfilled',
        circulars: results[3].status === 'fulfilled',
      });
      if (results[0].status === 'fulfilled') setOverview(results[0].value);
      else nextErrors.push('Portal overview is unavailable. Sync your portal data to refresh it.');
      if (results[1].status === 'fulfilled') setLeaves(results[1].value);
      else nextErrors.push('Leave summary could not be loaded.');
      if (results[2].status === 'fulfilled') setTickets(results[2].value);
      else nextErrors.push('Help desk summary could not be loaded.');
      if (results[3].status === 'fulfilled') setDepartmentCirculars(results[3].value);
      else nextErrors.push('Circulars could not be loaded.');
      setErrors(nextErrors);
      setLoading(false);
    });
    return () => { active = false; };
  }, [api, user.department]);

  const attendance = overview?.attendance;
  const profile = overview?.profile;
  const circulars = departmentCirculars;
  const ciaSubjects = overview?.cia.subjects ?? [];
  const seaSubjects = overview?.sea.subjects ?? [];
  const academicSubjects = useMemo(() => {
    const seaByCode = new Map(seaSubjects.map((subject) => [subject.subjectCode, subject]));
    const ciaByCode = new Map(ciaSubjects.map((subject) => [subject.subjectCode, subject]));
    const subjectCodes = Array.from(new Set([...ciaByCode.keys(), ...seaByCode.keys()]));
    return subjectCodes.map((subjectCode) => ({
      subjectCode,
      cia: ciaByCode.get(subjectCode),
      sea: seaByCode.get(subjectCode),
    }));
  }, [ciaSubjects, seaSubjects]);
  const examApplications = overview?.examApplications ?? [];
  const pendingExamApplications = examApplications.filter((application) => application.paymentStatus === 'PENDING');
  const pendingExamFees = pendingExamApplications.reduce((total, application) => total + application.feeAmountInr, 0);
  const examApplicationsAvailable = Boolean(overview?.examApplications.length);
  const attendanceAvailable = Boolean(attendance?.lastSyncedAt);
  const ciaAvailable = Boolean(overview?.cia.lastSyncedAt);
  const seaAvailable = Boolean(overview?.sea.lastSyncedAt);
  const attendancePct = Math.max(0, Math.min(100, attendance?.overallPercentage ?? 0));
  const isApprover = user.role === 'HOD' || user.role === 'ADMIN';
  const pendingLeaves = leaves.filter((leave) =>
    isApprover
      ? (user.role === 'HOD' ? leave.status === 'PENDING_HOD' : leave.status === 'PENDING_ADMIN')
      : leave.status === 'PENDING_HOD' || leave.status === 'PENDING_ADMIN'
  ).length;
  const openTickets = tickets.filter((ticket) => ticket.status !== 'RESOLVED').length;

  const recentNotices = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return [...circulars]
      .filter((item: Circular) => (departmentFilter === 'ALL' || item.department === departmentFilter || item.department === null) && (!query || `${item.title} ${item.content} ${item.department ?? ''}`.toLowerCase().includes(query)))
      .sort((a: Circular, b: Circular) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''))
      .slice(0, 6);
  }, [circulars, searchQuery, departmentFilter]);

  const filteredAcademicSubjects = academicSubjects
    .filter(({ subjectCode, cia, sea }) => !searchQuery.trim() || `${subjectCode} ${cia?.subjectName ?? ''} ${sea?.subjectName ?? ''}`.toLowerCase().includes(searchQuery.trim().toLowerCase()))
    .slice(0, 6);

  const activity = useMemo<DashboardActivity[]>(() => {
    const items: DashboardActivity[] = [
      ...circulars.map((item) => ({
        id: `notice-${item.id}`,
        title: item.title,
        detail: [item.department, item.issuedBy].filter(Boolean).join(' · '),
        timestamp: item.publishedAt,
        kind: 'notice' as const,
      })),
      ...leaves.map((item) => ({
        id: `leave-${item.id}`,
        title: `${item.type.replace('_', ' ')} request`,
        detail: `${item.applicantName ?? item.department ?? 'Campus'} · ${item.status.replace('_', ' ')}`,
        timestamp: item.updatedAt || item.createdAt,
        kind: 'leave' as const,
      })),
      ...tickets.map((item) => ({
        id: `ticket-${item.id}`,
        title: item.subject,
        detail: `${item.ticketNumber} · ${item.status.replace('_', ' ')}`,
        timestamp: item.updatedAt || item.createdAt,
        kind: 'ticket' as const,
      })),
    ];
    const query = searchQuery.trim().toLowerCase();
    return items
      .filter((item) => !query || `${item.title} ${item.detail}`.toLowerCase().includes(query))
      .sort((a, b) => (b.timestamp ?? '').localeCompare(a.timestamp ?? '')).slice(0, 6);
  }, [circulars, leaves, tickets, searchQuery]);

  const name = profile?.fullName || user.name || user.rollNumber;
  const department = profile?.department || user.department;

  return (
    <div className="jit-dashboard">
      {errors.map((message) => <div className="jit-error" key={message}>{message}</div>)}

      <section className="jit-dashboard-hero">
        <div className="jit-dashboard-hero-copy">
          <span className="jit-dashboard-eyebrow"><Sparkles size={13} /> JIT CAMPUS OVERVIEW</span>
          <h2>Welcome, {name.split(/\s+/)[0]}!</h2>
          <p>{[department, user.role, user.rollNumber, profile?.batch, profile?.semester ? `Semester ${profile.semester}` : null, profile?.section ? `Section ${profile.section}` : null].filter(Boolean).join(' · ')}</p>
        </div>
        <div className="jit-dashboard-avatar" aria-label={`Profile for ${name}`}>{initials(name)}</div>
      </section>

      <section className="jit-dashboard-stats" aria-label="Campus summary">
        {attendanceAvailable && <article className="jit-dashboard-stat jit-dashboard-stat-attendance">
          <div className="jit-dashboard-stat-top"><span>{attendance?.semester ?? profile?.semester ? `Semester ${attendance?.semester ?? profile?.semester} attendance` : 'Attendance'}</span><BookOpenCheck size={16} /></div>
          <strong>{attendancePct}%</strong>
          <div className="jit-dashboard-meter"><span style={{ width: `${attendancePct}%` }} /></div>
          <small>{attendance?.overallAttended ?? 0} of {attendance?.overallTotal ?? 0} classes attended</small>
        </article>}
        {loaded.leaves && <article className="jit-dashboard-stat">
          <div className="jit-dashboard-stat-top"><span>{isApprover ? 'Needs review' : 'Leave / OD'}</span><CalendarCheck size={16} /></div>
          <strong>{pendingLeaves}</strong>
          <small>{isApprover ? 'Requests in your approval queue' : 'Requests waiting for approval'}</small>
        </article>}
        {loaded.tickets && <article className="jit-dashboard-stat">
          <div className="jit-dashboard-stat-top"><span>Open cases</span><TicketCheck size={16} /></div>
          <strong>{openTickets}</strong>
          <small>Help desk tickets in progress</small>
        </article>}
        {loaded.circulars && <article className="jit-dashboard-stat">
          <div className="jit-dashboard-stat-top"><span>Notices</span><Bell size={16} /></div>
          <strong>{circulars.length}</strong>
          <small>Available college notices</small>
        </article>}
        {user.role === 'STUDENT' && examApplicationsAvailable && examApplications.length > 0 && (
          <article className="jit-dashboard-stat">
            <div className="jit-dashboard-stat-top"><span>Exam fees due</span><CreditCard size={16} /></div>
            <strong>₹{pendingExamFees.toLocaleString('en-IN')}</strong>
            <small>{pendingExamApplications.length} pending payment(s)</small>
          </article>
        )}
      </section>

      <section className="jit-dashboard-section jit-dashboard-actions-section">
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

      {(loading || filteredAcademicSubjects.length > 0) && <section className="jit-dashboard-section jit-dashboard-academics">
        <div className="jit-dashboard-section-title">
          <div><h3>Academic performance</h3><p>{overview?.cia.semester ? `Semester ${overview.cia.semester} · CIA and SEA marks` : 'Internal and semester assessment results'}</p></div>
          <button type="button" className="jit-dashboard-link" onClick={() => onNavigate('MARKS')}>View details <ArrowUpRight size={13} /></button>
        </div>
        {filteredAcademicSubjects.length ? (
          <div className="jit-dashboard-performance">
            <div className="jit-dashboard-performance-legend">{ciaAvailable && <span><i className="is-cia" />CIA</span>}{seaAvailable && <span><i className="is-sea" />SEA</span>}</div>
            {filteredAcademicSubjects.map(({ subjectCode, cia, sea }) => (
              <div className="jit-dashboard-performance-row" key={subjectCode}>
                <div className="jit-dashboard-performance-label"><strong>{subjectCode}</strong>{(cia?.subjectName ?? sea?.subjectName) && <span>{cia?.subjectName ?? sea?.subjectName}</span>}</div>
                {ciaAvailable && cia && <div className="jit-dashboard-performance-value"><span>CIA</span><b>{cia.totalMax === null ? cia.totalScored : `${cia.totalScored}/${cia.totalMax}`}</b>{cia.totalMax !== null && <div className="jit-dashboard-performance-track"><span className="is-cia" style={{ width: `${Math.max(0, Math.min(100, cia.totalScored / cia.totalMax * 100))}%` }} /></div>}</div>}
                {seaAvailable && sea && <div className="jit-dashboard-performance-value"><span>SEA</span><b>{sea.totalMax === null ? sea.totalScored : `${sea.totalScored}/${sea.totalMax}`}</b>{sea.totalMax !== null && <div className="jit-dashboard-performance-track"><span className="is-sea" style={{ width: `${Math.max(0, Math.min(100, sea.totalScored / sea.totalMax * 100))}%` }} /></div>}</div>}
              </div>
            ))}
          </div>
        ) : <div className="jit-dashboard-empty">Loading academic results…</div>}
      </section>}

      {attendance?.subjects.length ? <section className="jit-dashboard-section jit-dashboard-attendance">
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
        ) : null}
      </section> : null}

      {recentNotices.length > 0 && <section className="jit-dashboard-section jit-dashboard-notices-section">
        <div className="jit-dashboard-section-title">
          <div><h3>Latest notices</h3><p>Updates from your college portal</p></div>
          <button type="button" className="jit-dashboard-link" onClick={() => onNavigate('CIRCULARS')}>All notices <ArrowUpRight size={13} /></button>
        </div>
        <div className="jit-dashboard-filters">
          <select className="jit-dashboard-filter-select" aria-label="Filter notices by department" value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value as CircularAudience)}>
            <option value="ALL">All depts</option>
            {DEPARTMENTS.map((department) => <option key={department} value={department}>{department}</option>)}
          </select>
        </div>
        {recentNotices.length ? (
          <div className="jit-dashboard-notices">
            {recentNotices.map((notice) => (
              <button type="button" className="jit-dashboard-notice" key={notice.id} onClick={() => onNavigate('CIRCULARS')}>
                <span className="jit-dashboard-notice-mark"><Bell size={15} /></span>
                <span className="jit-dashboard-notice-copy"><strong>{notice.title}</strong>{(notice.department || notice.issuedBy) && <small>{[notice.department, notice.issuedBy].filter(Boolean).join(' · ')}</small>}</span>
                <span className="jit-dashboard-notice-date">{notice.publishedAt && displayDate(notice.publishedAt)} <ArrowUpRight size={13} /></span>
              </button>
            ))}
          </div>
        ) : null}
      </section>}

      {activity.length > 0 && <section className="jit-dashboard-section jit-dashboard-activity-section">
        <div className="jit-dashboard-section-title"><div><h3>Recent activity</h3><p>Latest notices, requests and support cases</p></div></div>
        {activity.length ? (
          <div className="jit-dashboard-activity">
            {activity.map((item) => (
              <article key={item.id} className="jit-dashboard-activity-item">
                <span className={`jit-dashboard-activity-icon is-${item.kind}`}>
                  {item.kind === 'notice' ? <Bell size={14} /> : item.kind === 'leave' ? <CalendarCheck size={14} /> : <TicketCheck size={14} />}
                </span>
                <span className="jit-dashboard-activity-copy"><strong>{item.title}</strong>{item.detail && <small>{item.detail}</small>}</span>
                {item.timestamp && <time>{displayDate(item.timestamp)}</time>}
              </article>
            ))}
          </div>
        ) : null}
      </section>}

    </div>
  );
};



