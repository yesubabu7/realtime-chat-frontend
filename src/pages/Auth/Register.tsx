import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import { register as registerUser } from '../../api/auth';
import { FormField } from '../../components/FormField';
import { useAuth } from '../../context/AuthContext';
import { registerSchema, type RegisterForm } from '../../features/auth/schemas';
import { applyServerErrors } from '../../features/auth/serverErrors';

export default function Register() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({ resolver: zodResolver(registerSchema), mode: 'onTouched' });

  const onSubmit = async ({ username, email, password }: RegisterForm) => {
    try {
      const { data } = await registerUser({ username, email, password });
      login(data.accessToken, data.user);
      toast.success('Account created!');
      navigate('/', { replace: true });
    } catch (err) {
      const message = applyServerErrors(err, setError, ['username', 'email', 'password']);
      if (message) toast.error(message);
    }
  };

  return (
    <main className="auth-container">
      <h1>Create account</h1>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <FormField label="Username" autoComplete="username" registration={register('username')} error={errors.username} />
        <FormField label="Email" type="email" autoComplete="email" registration={register('email')} error={errors.email} />
        <FormField
          label="Password"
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
          {isSubmitting ? 'Creating...' : 'Register'}
        </button>
      </form>
      <p>
        Have an account? <Link to="/login">Log in</Link>
      </p>
    </main>
  );
}
