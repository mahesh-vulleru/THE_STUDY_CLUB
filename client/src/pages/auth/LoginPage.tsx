import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email'),
  password: z.string().min(1, 'Password is required'),
});

type LoginForm = z.infer<typeof loginSchema>;

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@studyclub.in', redirect: '/dashboard/admin' },
  { label: 'Manager', email: 'manager@studyclub.in', redirect: '/dashboard/manager' },
  { label: 'Staff', email: 'staff@studyclub.in', redirect: '/dashboard/staff' },
  { label: 'Café', email: 'manager@studyclub.in', redirect: '/dashboard/cafe' },
  { label: 'Student', email: 'student@studyclub.in', redirect: '/dashboard/student' },
];

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [serverError, setServerError] = useState('');
  const [targetRedirect, setTargetRedirect] = useState<string | null>(
    searchParams.get('redirect')
  );

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  const handleQuickFill = (account: (typeof DEMO_ACCOUNTS)[number]) => {
    setValue('email', account.email, { shouldValidate: true });
    setValue('password', 'Password123!', { shouldValidate: true });
    setTargetRedirect(account.redirect);
    setServerError('');
  };

  const onSubmit = async (data: LoginForm) => {
    setServerError('');
    try {
      const user = await login(data.email, data.password);
      if (targetRedirect && targetRedirect.startsWith('/dashboard/')) {
        navigate(targetRedirect);
        return;
      }
      if (user.role === 'ADMIN' || user.role === 'SUPER_ADMIN') {
        navigate('/dashboard/admin');
      } else if (user.role === 'MANAGER') {
        navigate('/dashboard/manager');
      } else if (user.role === 'STAFF') {
        navigate('/dashboard/staff');
      } else {
        navigate('/dashboard/student');
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Invalid email or password';
      setServerError(msg);
    }
  };

  return (
    <div className="flex min-h-[80vh] items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md">
        <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[#B89550]">
          Member Access
        </span>
        <h1 className="mt-1 font-serif text-3xl font-bold text-[#17251D]">Welcome Back</h1>
        <p className="mt-1 text-sm text-stone-500">Sign in to your THE STUDY CLUB account.</p>

        {serverError && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          <Input
            label="Email Address"
            type="email"
            placeholder="you@example.com"
            error={errors.email?.message}
            {...register('email')}
          />
          <Input
            label="Password"
            type="password"
            placeholder="••••••••"
            error={errors.password?.message}
            {...register('password')}
          />
          <div className="flex justify-end">
            <Link to="/forgot-password" className="text-xs font-medium text-[#26382B] hover:underline">
              Forgot password?
            </Link>
          </div>
          <Button type="submit" isLoading={isSubmitting} className="w-full">
            Sign In
          </Button>
        </form>

        <div className="mt-5 border-t border-stone-200 pt-4">
          <p className="mb-2 text-center text-[11px] font-semibold uppercase tracking-wider text-stone-500">
            Quick Auto-Fill (Demo)
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.label}
                type="button"
                onClick={() => handleQuickFill(acc)}
                className="rounded-lg border border-stone-300 bg-[#F5F0E6]/60 px-2.5 py-1 text-xs font-medium text-[#17251D] hover:border-[#B89550] hover:bg-[#B89550]/15 transition-colors"
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-stone-600">
          New to THE STUDY CLUB?{' '}
          <Link to="/register" className="font-semibold text-[#26382B] hover:underline">
            Create a Student Account
          </Link>
        </p>
      </Card>
    </div>
  );
};
