import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (data: LoginForm) => {
    setServerError('');
    try {
      const user = await login(data.email, data.password);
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
