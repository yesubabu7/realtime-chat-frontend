import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { login } from '../../api/auth';
import { FormField } from '../../components/FormField';
import { useAuth } from '../../context/AuthContext';
import { loginSchema, type LoginForm } from '../../features/auth/schemas';
import { applyServerErrors } from '../../features/auth/serverErrors';

export default function Login() {
  const { login: authLogin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // react-hook-form keeps inputs uncontrolled (refs, not state), so typing
  // does not re-render the whole form on every keystroke.
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values: LoginForm) => {
    try {
      const { data } = await login(values);
      authLogin(data.accessToken, data.user);
      // Go back to the page that sent us to login, if any.
      const from = (location.state as { from?: string } | null)?.from ?? '/';
      navigate(from, { replace: true });
    } catch (err) {
      const message = applyServerErrors(err, setError, ['email', 'password']);
      if (message) toast.error(message);
    }
  };

  return (
    <main className="auth-container">
      <h1>Log in</h1>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <FormField label="Email" type="email" autoComplete="email" registration={register('email')} error={errors.email} />
        <FormField
          label="Password"
          type="password"
          autoComplete="current-password"
          registration={register('password')}
          error={errors.password}
        />
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Logging in...' : 'Log in'}
        </button>
      </form>
      <p>
        <Link to="/forgot-password">Forgot password?</Link>
      </p>
      <p>
        No account? <Link to="/register">Register</Link>
      </p>
    </main>
  );
}
