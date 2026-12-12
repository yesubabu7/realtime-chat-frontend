import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { Avatar } from '../../components/Avatar';
import { useAuth } from '../../context/AuthContext';
import { formatDay, formatTime } from '../../utils/format';
import {
  useGetMyProfileQuery,
  useGetSessionsQuery,
  useRevokeSessionMutation,
  useUpdateProfileMutation,
  useUploadAvatarMutation,
} from './usersApi';

const profileSchema = z.object({ bio: z.string().trim().max(200, 'At most 200 characters') });
type ProfileForm = z.infer<typeof profileSchema>;

export default function ProfilePage() {
  const { user } = useAuth();
  const { data: profile } = useGetMyProfileQuery();
  const { data: sessions = [] } = useGetSessionsQuery();
  const [updateProfile] = useUpdateProfileMutation();
  const [uploadAvatar, { isLoading: uploading }] = useUploadAvatarMutation();
  const [revoke] = useRevokeSessionMutation();
  const fileRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProfileForm>({ resolver: zodResolver(profileSchema), defaultValues: { bio: '' } });

  // useWatch re-renders only for this field (for the character counter).
  const bio = useWatch({ control, name: 'bio' });

  // Fill the form once the profile arrives.
  useEffect(() => {
    if (profile) reset({ bio: profile.bio });
  }, [profile, reset]);

  const onSubmit = async (values: ProfileForm) => {
    try {
      await updateProfile(values).unwrap();
      toast.success('Profile saved');
    } catch (err) {
      toast.error((err as { message: string }).message);
    }
  };

  const onAvatar = async (file?: File) => {
    if (!file) return;
    try {
      await uploadAvatar(file).unwrap();
      toast.success('Avatar updated');
    } catch (err) {
      toast.error((err as { message: string }).message);
    }
  };

  return (
    <main className="page">
      <Link to="/" className="back-link">
        ← Back to chats
      </Link>
      <h1>Profile</h1>

      <section className="card profile-card">
        <button className="avatar-upload" onClick={() => fileRef.current?.click()} disabled={uploading} title="Change avatar">
          <Avatar name={user?.username ?? '?'} url={profile?.avatarUrl} size={96} />
          <span>{uploading ? 'Uploading...' : 'Change'}</span>
        </button>
        <input
          ref={fileRef}
          type="file"
          hidden
          accept="image/jpeg,image/png,image/webp,image/gif"
          onChange={(e) => onAvatar(e.target.files?.[0])}
        />
        <div>
          <h2>{user?.username}</h2>
          <p className="hint">{user?.email}</p>
        </div>
      </section>

      <section className="card">
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="form-field">
            <label htmlFor="bio">Bio</label>
            <textarea id="bio" rows={3} maxLength={200} {...register('bio')} aria-invalid={!!errors.bio} />
            <span className="hint">{bio?.length ?? 0}/200</span>
            {errors.bio && <span className="field-error">{errors.bio.message}</span>}
          </div>
          <button type="submit" disabled={!isDirty || isSubmitting}>
            Save
          </button>
        </form>
      </section>

      <section className="card">
        <h2>Active sessions</h2>
        <p className="hint">Every device where you're logged in. Revoking one logs it out.</p>
        <ul className="session-list">
          {sessions.map((s) => (
            <li key={s.id}>
              <div>
                <strong>{s.userAgent?.split(')')[0].split('(')[1] ?? s.userAgent ?? 'Unknown device'}</strong>
                {s.current && <span className="tag">This device</span>}
                <div className="hint">
                  {s.ip} · last active {formatDay(s.lastActiveAt)} {formatTime(s.lastActiveAt)}
                </div>
              </div>
              {!s.current && (
                <button className="danger" onClick={() => revoke(s.id)}>
                  Revoke
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
