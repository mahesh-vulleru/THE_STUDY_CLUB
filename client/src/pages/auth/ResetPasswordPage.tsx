import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { authService } from '../../services/authService';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';

export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [token, setToken] = useState(searchParams.get('token') || '');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await authService.resetPassword(token, password);
      setStatus(res.message);
    } catch {
      setStatus('Invalid or expired reset token.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[75vh] items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md">
        <h1 className="font-serif text-3xl font-bold text-[#17251D]">Reset Password</h1>
        {status && (
          <div className="mt-4 rounded-lg border border-stone-200 bg-stone-50 p-3 text-xs text-stone-800">
            {status}
          </div>
        )}
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <Input
            label="Reset Token"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            required
          />
          <Input
            label="New Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <Button type="submit" isLoading={loading} className="w-full">
            Update Password
          </Button>
        </form>
        <p className="mt-5 text-center text-xs">
          <Link to="/login" className="font-semibold text-[#26382B] hover:underline">
            Return to Login
          </Link>
        </p>
      </Card>
    </div>
  );
};
