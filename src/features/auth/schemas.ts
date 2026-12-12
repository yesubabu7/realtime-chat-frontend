import { z } from 'zod';

// Same rules as the backend's Zod schemas, so most mistakes are caught
// before a request is sent. The server still validates: client checks are
// for user experience, never for security.

const email = z.email('Enter a valid email').trim();
const password = z
  .string()
  .min(8, 'At least 8 characters')
  .max(72, 'At most 72 characters');

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required'),
});

export const registerSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3, 'At least 3 characters')
      .max(30, 'At most 30 characters')
      .regex(/^[a-zA-Z0-9_.]+$/, 'Only letters, digits, _ and .'),
    email,
    password,
    confirmPassword: z.string(),
  })
  // Cross-field rule; the error is attached to confirmPassword.
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({ password, confirmPassword: z.string() })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export type LoginForm = z.infer<typeof loginSchema>;
export type RegisterForm = z.infer<typeof registerSchema>;
export type ForgotPasswordForm = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordForm = z.infer<typeof resetPasswordSchema>;
