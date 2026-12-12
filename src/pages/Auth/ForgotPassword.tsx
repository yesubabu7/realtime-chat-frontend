import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { forgotPassword } from '../../api/auth';
import { errorMessage } from '../../api/client';
import { FormField } from '../../components/FormField';
import { forgotPasswordSchema, type ForgotPasswordForm } from '../../features/auth/schemas';

export default function ForgotPassword() {
  const [sent, setSent] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordForm>({ resolver: zodResolver(forgotPasswordSchema) });

  const onSubmit = async ({ email }: ForgotPasswordForm) => {
    try {
      await forgotPassword(email);
      setSent(true);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <main className="auth-container">
      <h1>Forgot password</h1>
      {sent ? (
        // Same message whether or not the email exists (no account enumeration).
        <p>If that email is registered, a reset link is on its way. Check your inbox.</p>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <FormField label="Email" type="email" autoComplete="email" registration={register('email')} error={errors.email} />
          <button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Sending...' : 'Send reset link'}
          </button>
        </form>
      )}
      <p>
        <Link to="/login">Back to login</Link>
      </p>
    </main>
  );
}
