import React, { useEffect, useState } from 'react';
import { StudentProfile } from '@jit-campus/shared';
import { WidgetApiClient } from '../api';

interface ProfileTabProps {
  api: WidgetApiClient;
  initialProfile?: StudentProfile | null;
  onRequireRelogin?: () => void;
}

type EditableProfile = {
  mentorName: string;
  hostelOrDayScholar: string;
  busRoute: string;
  officialEmail: string;
  extraDetails: string;
};

const emptyEditable: EditableProfile = {
  mentorName: '', hostelOrDayScholar: '', busRoute: '', officialEmail: '', extraDetails: '',
};

function valueOrEmpty(value: string | number | null | undefined): string {
  return value === null || value === undefined ? '' : String(value);
}

export const ProfileTab: React.FC<ProfileTabProps> = ({ api, initialProfile, onRequireRelogin }) => {
  const [profile, setProfile] = useState<StudentProfile | null>(initialProfile ?? null);
  const [loading, setLoading] = useState(!initialProfile);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [editable, setEditable] = useState<EditableProfile>(emptyEditable);

  useEffect(() => {
    if (initialProfile) setProfile(initialProfile);
    setLoading(true);
    setError(null);
    api.getProfile().then(setProfile).catch((err: unknown) => {
      setError(err instanceof Error ? err.message : 'Unable to fetch portal profile');
    }).finally(() => setLoading(false));
  }, [api, initialProfile]);

  useEffect(() => {
    if (!profile) return;
    try {
      const saved = localStorage.getItem(`jit-profile-edits:${profile.userId}`);
      const parsed = saved ? JSON.parse(saved) as Partial<EditableProfile> : {};
      setEditable({
        mentorName: parsed.mentorName ?? valueOrEmpty(profile.mentorName),
        hostelOrDayScholar: parsed.hostelOrDayScholar ?? valueOrEmpty(profile.hostelOrDayScholar),
        busRoute: parsed.busRoute ?? valueOrEmpty(profile.busRoute),
        officialEmail: parsed.officialEmail ?? valueOrEmpty(profile.officialEmail),
        extraDetails: parsed.extraDetails ?? '',
      });
    } catch {
      setEditable({
        mentorName: valueOrEmpty(profile.mentorName),
        hostelOrDayScholar: valueOrEmpty(profile.hostelOrDayScholar),
        busRoute: valueOrEmpty(profile.busRoute),
        officialEmail: valueOrEmpty(profile.officialEmail),
        extraDetails: '',
      });
    }
  }, [profile]);

  if (loading && !profile) return <div className="jit-muted">Loading profile…</div>;
  if (error && !profile) return <div className="jit-error">{error}</div>;
  if (!profile) return <div className="jit-card">Profile has not been synced yet.{onRequireRelogin && <button type="button" className="jit-btn jit-btn-secondary" onClick={onRequireRelogin}>Sign in again</button>}</div>;

  const accommodation = editable.hostelOrDayScholar === 'HOSTELLER'
    ? 'Hosteller'
    : editable.hostelOrDayScholar === 'DAY_SCHOLAR' ? 'Day Scholar' : '';
  const rows: Array<{ label: string; value: string; key?: keyof EditableProfile }> = [
    { label: 'Full Name', value: valueOrEmpty(profile.fullName) },
    { label: 'Roll No', value: profile.rollNumber },
    { label: 'Department', value: valueOrEmpty(profile.department) },
    { label: 'Semester', value: valueOrEmpty(profile.semester) },
    { label: 'Section', value: valueOrEmpty(profile.section) },
    { label: 'Batch', value: valueOrEmpty(profile.batch) },
    { label: 'Regulation', value: valueOrEmpty(profile.regulation) },
    { label: 'Mentor', value: editable.mentorName, key: 'mentorName' },
    { label: 'Hostel / Day Scholar', value: accommodation, key: 'hostelOrDayScholar' },
    { label: 'Bus Route', value: editable.busRoute, key: 'busRoute' },
    { label: 'Email', value: editable.officialEmail, key: 'officialEmail' },
    { label: 'Phone', value: valueOrEmpty(profile.phone) },
    { label: 'Additional details', value: editable.extraDetails, key: 'extraDetails' },
  ];

  const save = () => {
    localStorage.setItem(`jit-profile-edits:${profile.userId}`, JSON.stringify(editable));
    setEditing(false);
  };

  return (
    <div className="jit-form">
      <div className="jit-card">
        <div className="jit-profile-heading">
          <div>
            <h3>Student Profile</h3>
            <p>{profile.fullName || profile.rollNumber}{profile.department ? ` · ${profile.department}` : ''}</p>
          </div>
          {editing ? <div className="jit-row"><button type="button" className="jit-btn jit-btn-secondary" onClick={() => setEditing(false)}>Cancel</button><button type="button" className="jit-btn jit-btn-primary" onClick={save}>Save</button></div> : <button type="button" className="jit-btn jit-btn-secondary" onClick={() => setEditing(true)}>Edit details</button>}
        </div>
        <div className="jit-profile-fields">
          {rows.map((row) => (
            <div className="jit-profile-field" key={row.label}>
              <span className="jit-muted">{row.label}</span>
              {editing && row.key ? (
                row.key === 'hostelOrDayScholar' ? <select className="jit-select" aria-label={row.label} value={editable.hostelOrDayScholar} onChange={(event) => setEditable((current) => ({ ...current, hostelOrDayScholar: event.target.value }))}><option value="">Select accommodation</option><option value="HOSTELLER">Hosteller</option><option value="DAY_SCHOLAR">Day Scholar</option></select>
                  : row.key === 'extraDetails' ? <textarea className="jit-textarea" aria-label={row.label} rows={3} value={editable.extraDetails} placeholder="Add any extra profile details" onChange={(event) => setEditable((current) => ({ ...current, extraDetails: event.target.value }))} />
                    : <input className="jit-input" aria-label={row.label} type={row.key === 'officialEmail' ? 'email' : 'text'} value={editable[row.key]} onChange={(event) => setEditable((current) => ({ ...current, [row.key!]: event.target.value }))} />
              ) : <strong>{row.value}</strong>}
            </div>
          ))}
        </div>
        <small className="jit-muted">Edits are saved in this browser only.</small>
      </div>
    </div>
  );
};
