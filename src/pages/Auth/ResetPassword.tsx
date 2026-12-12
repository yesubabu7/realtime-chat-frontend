import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { resetPassword } from '../../api/auth';
import { errorMessage } from '../../api/client';
import { FormField } from '../../components/FormField';
import { resetPasswordSchema, type ResetPasswordForm } from '../../features/auth/schemas';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordForm>({ resolver: zodResolver(resetPasswordSchema), mode: 'onTouched' });

  const onSubmit = async ({ password }: ResetPasswordForm) => {
    try {
      const { data } = await resetPassword(token, password);
      toast.success(data.message);
      navigate('/login', { replace: true });
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  if (!token) {
    return (
      <main className="auth-container">
        <h1>Invalid link</h1>
        <p>
          This reset link is missing its token. <Link to="/forgot-password">Request a new one</Link>
        </p>
      </main>
    );
  }

  return (
    <main className="auth-container">
      <h1>Choose a new password</h1>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <FormField
          label="New password"
          type="password"
          autoComplete="new-password"
          registration={register('password')}
          error={errors.password}
        />
        <FormField
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          registration={register('confirmPassword')}
          error={errors.confirmPassword}
        />
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : 'Reset password'}
        </button>
      </form>
    </main>
  );
}
