import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { toast } from 'sonner';
import type { LoginRequest } from '@shared/api.interface';
import { Button } from '@client/src/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@client/src/components/ui/form';
import { Input } from '@client/src/components/ui/input';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { useAuth } from '@client/src/lib/auth';

const loginSchema = z.object({
  username: z.string().trim().min(1, '请输入用户名'),
  password: z.string().min(1, '请输入密码'),
});

type LoginValues = z.infer<typeof loginSchema>;

interface LoginErrorState {
  message: string;
  rejected: boolean;
  username: string;
}

const getErrorStatus = (error: unknown): number | undefined => {
  if (typeof error !== 'object' || error === null) return undefined;
  return (error as { response?: { status?: number } }).response?.status;
};

const resolveRedirect = (raw: string | null): string => {
  if (raw && raw.startsWith('/') && !raw.startsWith('//')) return raw;
  return '/';
};

const LoginPage = () => {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTo = resolveRedirect(searchParams.get('redirect'));
  const [submitError, setSubmitError] = useState<LoginErrorState | null>(null);

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: '', password: '' },
  });

  const loginMutation = useMutation({
    mutationFn: (request: LoginRequest) => login(request),
    retry: false,
    onSuccess: () => {
      setSubmitError(null);
      toast.success('登录成功');
      navigate(redirectTo, { replace: true });
    },
    onError: (error: unknown, request: LoginRequest) => {
      const message = getApiErrorMessage(
        error,
        '登录失败，请检查用户名和密码',
      );
      const rejected =
        getErrorStatus(error) === 403 && message.includes('驳回');
      setSubmitError({
        message,
        rejected,
        username: request.username,
      });
      if (!rejected) {
        toast.error(message);
      }
    },
  });

  const onSubmit: SubmitHandler<LoginValues> = (values) => {
    loginMutation.mutate({
      username: values.username.trim(),
      password: values.password,
    });
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-md px-6 py-16 sm:py-24">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="mt-4 h-10 w-40" />
        <Skeleton className="mt-4 h-4 w-full" />
        <div className="mt-10 space-y-6">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-11 w-full rounded-full" />
        </div>
      </div>
    );
  }

  if (user) {
    return <Navigate to={redirectTo} replace />;
  }

  const submitting = loginMutation.isPending || form.formState.isSubmitting;

  return (
    <div className="mx-auto max-w-md px-6 py-16 sm:py-24">
      <p className="eyebrow">Sign in</p>
      <h1 className="font-display mt-3 text-4xl font-normal tracking-tight sm:text-5xl">
        登录
      </h1>
      <p className="mt-4 text-sm leading-relaxed text-[#6F6F6F]">
        登录后可以写文章、创建子刊、点赞与留言。
      </p>

      {submitError ? (
        <div className="mt-8 border-y border-black/10 py-4 text-sm">
          <p className="text-black">{submitError.message}</p>
          {submitError.rejected ? (
            <Button
              asChild
              className="mt-3 rounded-full bg-black px-6 text-sm text-white hover:scale-[1.03]"
            >
              <Link
                to={`/register?resubmit=${encodeURIComponent(submitError.username)}`}
              >
                重新提交注册
              </Link>
            </Button>
          ) : null}
        </div>
      ) : null}

      <Form {...form}>
        <form
          noValidate
          onSubmit={form.handleSubmit(onSubmit)}
          className="mt-10 space-y-6"
        >
          <FormField
            control={form.control}
            name="username"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  用户名{' '}
                  <span aria-hidden="true" className="text-[#6F6F6F]">
                    *
                  </span>
                  <span className="en-label ml-2 hidden sm:inline">Username</span>
                </FormLabel>
                <FormControl>
                  <Input
                    autoComplete="username"
                    placeholder="请输入用户名"
                    className="rounded-lg border-black/15 bg-white"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  密码{' '}
                  <span aria-hidden="true" className="text-[#6F6F6F]">
                    *
                  </span>
                  <span className="en-label ml-2 hidden sm:inline">Password</span>
                </FormLabel>
                <FormControl>
                  <Input
                    type="password"
                    autoComplete="current-password"
                    placeholder="请输入密码"
                    className="rounded-lg border-black/15 bg-white"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button
            type="submit"
            className="h-11 w-full rounded-full bg-black text-sm text-white hover:scale-[1.02]"
            disabled={submitting}
          >
            {submitting ? '登录中…' : '登录'}
            <span className="en-label ml-2 hidden sm:inline">Sign in</span>
          </Button>
        </form>
      </Form>

      <p className="mt-8 text-sm text-[#6F6F6F]">
        还没有账号？
        <Link
          to={`/register${redirectTo !== '/' ? `?redirect=${encodeURIComponent(redirectTo)}` : ''}`}
          className="ml-1.5 text-black underline decoration-1 underline-offset-4 hover:decoration-2"
        >
          去注册
          <span className="en-label ml-1.5 hidden sm:inline">Sign up</span>
        </Link>
      </p>
    </div>
  );
};

export default LoginPage;
