import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCircle2, History, KeyRound, ShieldCheck } from 'lucide-react';
import { Card } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { useAuth } from '../../../context/AuthContext';
import { studentService } from '../studentService';
import { StudentAccountActivity, StudentOverview, StudentPreferences } from '../types';

interface ProfileTabProps {
  overview: StudentOverview | null;
}

export const ProfileTab: React.FC<ProfileTabProps> = ({ overview }) => {
  const { user, updateUser } = useAuth();
  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    institution: '',
    courseOrField: '',
  });
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<StudentPreferences>({
    bookingReminders: true,
    expiryAlerts: true,
    announcements: true,
    emailDigest: false,
  });
  const [activity, setActivity] = useState<StudentAccountActivity | null>(null);

  useEffect(() => {
    studentService.getPreferences().then(setPrefs).catch(() => {});
    studentService.getAccountActivity().then(setActivity).catch(() => {});
  }, []);

  const togglePref = async (key: keyof StudentPreferences) => {
    const nextVal = !prefs[key];
    setPrefs((prev) => ({ ...prev, [key]: nextVal }));
    try {
      const saved = await studentService.updatePreferences({ [key]: nextVal });
      setPrefs(saved);
    } catch {
      setPrefs((prev) => ({ ...prev, [key]: !nextVal }));
    }
  };

  useEffect(() => {
    if (user) {
      setForm({
        fullName: user.fullName || '',
        phone: user.phone || '',
        institution: user.institution || '',
        courseOrField: user.courseOrField || '',
      });
    }
  }, [user]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setError(null);
    setSuccess(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const trimmedName = form.fullName.trim();
    if (trimmedName.length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }

    setIsSaving(true);
    try {
      const updated = await studentService.updateProfile({
        fullName: trimmedName,
        phone: form.phone.trim(),
        institution: form.institution.trim(),
        courseOrField: form.courseOrField.trim(),
      });
      updateUser(updated);
      setSuccess('Profile updated successfully.');
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to update profile. Please try again.';
      setError(message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      {/* Editable Profile Form */}
      <Card className="lg:col-span-2">
        <h3 className="font-serif text-xl font-bold text-[#17251D]">Profile Details</h3>
        <p className="mt-1 text-sm text-stone-600">
          Update your personal and academic information. Email and role are managed by admins.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <Input
            label="Full Name"
            name="fullName"
            value={form.fullName}
            onChange={handleChange}
            required
            minLength={2}
            maxLength={100}
          />
          <Input
            label="Email Address"
            value={user?.email || ''}
            disabled
            helperText="Contact support to change your account email."
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Phone Number"
              name="phone"
              value={form.phone}
              onChange={handleChange}
              placeholder="+91 98765 43210"
              maxLength={20}
            />
            <Input
              label="Institution"
              name="institution"
              value={form.institution}
              onChange={handleChange}
              placeholder="College or University"
              maxLength={120}
            />
          </div>
          <Input
            label="Course / Field of Study"
            name="courseOrField"
            value={form.courseOrField}
            onChange={handleChange}
            placeholder="e.g. Computer Science, UPSC, Design"
            maxLength={120}
          />

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}
          {success && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
              <CheckCircle2 className="h-4 w-4" />
              <span>{success}</span>
            </div>
          )}

          <div className="pt-2">
            <Button type="submit" isLoading={isSaving}>
              Save Changes
            </Button>
          </div>
        </form>
      </Card>

      {/* Account & Membership Status */}
      <div className="space-y-6">
        <Card>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
            <ShieldCheck className="h-4 w-4 text-[#B89550]" />
            Account State
          </div>
          <div className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-stone-600">Status</span>
              <Badge variant={user?.isActive === false ? 'danger' : 'success'}>
                {user?.isActive === false ? 'INACTIVE' : 'ACTIVE'}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-stone-600">Role</span>
              <Badge variant="gold">{user?.role || 'STUDENT'}</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-stone-600">Membership</span>
              <Badge variant={overview?.membership?.status === 'ACTIVE' ? 'success' : 'neutral'}>
                {overview?.membership?.status || 'NONE'}
              </Badge>
            </div>
            {overview?.membership?.plan?.name && (
              <div className="flex items-center justify-between">
                <span className="text-stone-600">Plan</span>
                <span className="font-medium text-[#17251D]">{overview.membership.plan.name}</span>
              </div>
            )}
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
            <Bell className="h-4 w-4 text-[#B89550]" />
            Notification Preferences
          </div>
          <div className="mt-4 space-y-2.5 text-sm">
            {(
              [
                ['bookingReminders', 'Booking Reminders'],
                ['expiryAlerts', 'Membership Expiry Alerts'],
                ['announcements', 'Club Announcements'],
                ['emailDigest', 'Weekly Email Digest'],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex cursor-pointer items-center justify-between text-stone-700"
              >
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={prefs[key]}
                  onChange={() => togglePref(key)}
                  className="h-4 w-4 rounded accent-[#26382B]"
                />
              </label>
            ))}
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
            <History className="h-4 w-4 text-[#B89550]" />
            Recent Activity
          </div>
          <div className="mt-3 space-y-2 text-xs text-stone-600">
            <p>
              Last Login:{' '}
              <span className="font-semibold text-[#17251D]">
                {activity?.lastLoginAt
                  ? new Date(activity.lastLoginAt).toLocaleString('en-IN', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })
                  : 'Just now'}
              </span>
            </p>
            {activity?.accountCreatedAt && (
              <p>
                Member Since:{' '}
                <span className="font-semibold text-[#17251D]">
                  {new Date(activity.accountCreatedAt).toLocaleDateString('en-IN', {
                    dateStyle: 'medium',
                  })}
                </span>
              </p>
            )}
            {activity && activity.recentEvents.length > 0 && (
              <ul className="mt-2 divide-y divide-stone-100 border-t border-stone-100 pt-2">
                {activity.recentEvents.slice(0, 5).map((ev) => (
                  <li key={ev.id} className="flex justify-between py-1">
                    <span className="font-medium text-[#17251D]">{ev.action}</span>
                    <span>{new Date(ev.createdAt).toLocaleDateString('en-IN')}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
            <KeyRound className="h-4 w-4 text-[#B89550]" />
            Security
          </div>
          <p className="mt-2 text-sm text-stone-600">
            Need a new password? Use the shared password-reset flow.
          </p>
          <Link to="/forgot-password" className="mt-4 inline-block">
            <Button variant="outline" size="sm">
              Reset Password
            </Button>
          </Link>
        </Card>
      </div>
    </div>
  );
};
