import { useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm, useWatch, type SubmitHandler } from 'react-hook-form';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { toast } from 'sonner';
import {
  ACCOUNT_TYPES,
  ACCOUNT_TYPE_LABELS,
  type AccountType,
  type RegisterRequest,
  type RegisterResponse,
  type ResubmitRequest,
  type UserStatus,
} from '@shared/api.interface';
import { Button } from '@client/src/components/ui/button';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@client/src/components/ui/form';
import { Input } from '@client/src/components/ui/input';
import { Label } from '@client/src/components/ui/label';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { useAuth } from '@client/src/lib/auth';
import { cn } from '@/lib/utils';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const buildRegisterSchema = (resubmitMode: boolean) =>
  z
    .object({
      inviteCode: resubmitMode
        ? z.string()
        : z.string().trim().min(1, '请输入邀请码'),
      accountType: z.enum(ACCOUNT_TYPES),
      email: z
        .string()
        .trim()
        .refine(
          (value) => value === '' || EMAIL_RE.test(value),
          '请输入正确的邮箱地址',
        ),
      username: resubmitMode
        ? z.string()
        : z
            .string()
            .trim()
            .regex(
              /^[a-zA-Z0-9_]{3,20}$/,
              '用户名需为 3-20 位字母、数字或下划线',
            ),
      nickname: z
        .string()
        .trim()
        .min(1, '请输入显示名')
        .max(20, '显示名最多 20 个字符'),
      password: resubmitMode
        ? z.string().min(1, '请输入原密码')
        : z.string().min(6, '密码至少 6 位').max(32, '密码最多 32 位'),
      confirmPassword: resubmitMode
        ? z.string()
        : z.string().min(1, '请再次输入密码'),
    })
    .superRefine((data, ctx) => {
      if (data.accountType === 'creator' && !data.email.trim()) {
        ctx.addIssue({
          code: 'custom',
          path: ['email'],
          message: '创作账户需填写联系邮箱',
        });
      }
      if (!resubmitMode && data.password !== data.confirmPassword) {
        ctx.addIssue({
          code: 'custom',
          path: ['confirmPassword'],
          message: '两次输入的密码不一致',
        });
      }
    });

type RegisterValues = z.infer<ReturnType<typeof buildRegisterSchema>>;

type SubmitInput =
  | { mode: 'register'; request: RegisterRequest }
  | { mode: 'resubmit'; request: ResubmitRequest };

const resolveRedirect = (raw: string | null): string => {
  if (raw && raw.startsWith('/') && !raw.startsWith('//')) return raw;
  return '/';
};

const RegisterPage = () => {
  const { user, loading, register, resubmit } = useAuth();
  const [searchParams] = useSearchParams();
  const redirectTo = resolveRedirect(searchParams.get('redirect'));
  const resubmitUsername = (searchParams.get('resubmit') ?? '').trim();
  const resubmitMode = resubmitUsername.length > 0;
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);
  const [submittedStatus, setSubmittedStatus] = useState<UserStatus | null>(null);

  const schema = useMemo(
    () => buildRegisterSchema(resubmitMode),
    [resubmitMode],
  );

  const form = useForm<RegisterValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      inviteCode: '',
      accountType: 'browse',
      email: '',
      username: resubmitUsername,
      nickname: '',
      password: '',
      confirmPassword: '',
    },
  });

  const accountTypeValue: AccountType =
    useWatch({ control: form.control, name: 'accountType' }) ?? 'browse';

  const submitMutation = useMutation({
    mutationFn: (input: SubmitInput) =>
      input.mode === 'resubmit'
        ? resubmit(input.request)
        : register(input.request),
    retry: false,
    onSuccess: (response: RegisterResponse) => {
      setSubmittedStatus(response.status);
      setSubmittedMessage(
        response.message || '申请已提交，等待管理员审核通过后即可登录。',
      );
    },
    onError: (error: unknown) => {
      toast.error(
        getApiErrorMessage(
          error,
          resubmitMode ? '重新提交失败，请稍后重试' : '注册失败，请稍后重试',
        ),
      );
    },
  });

  const onSubmit: SubmitHandler<RegisterValues> = (values) => {
    const email = values.email.trim();
    if (resubmitMode) {
      const request: ResubmitRequest = {
        username: resubmitUsername,
        password: values.password,
        nickname: values.nickname.trim(),
        accountType: values.accountType,
        email: email || undefined,
      };
      submitMutation.mutate({ mode: 'resubmit', request });
      return;
    }
    const request: RegisterRequest = {
      username: values.username.trim(),
      nickname: values.nickname.trim(),
      password: values.password,
      inviteCode: values.inviteCode.trim(),
      accountType: values.accountType,
      email: email || undefined,
    };
    submitMutation.mutate({ mode: 'register', request });
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-md px-6 py-16 sm:py-24">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="mt-4 h-10 w-48" />
        <Skeleton className="mt-4 h-4 w-full" />
        <div className="mt-10 space-y-6">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
          <Skeleton className="h-11 w-full rounded-full" />
        </div>
      </div>
    );
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  if (submittedMessage !== null) {
    const autoApproved = submittedStatus === 'approved';
    return (
      <div className="mx-auto max-w-md px-6 py-16 sm:py-24">
        <p className="eyebrow">{autoApproved ? 'Ready' : 'Pending review'}</p>
        <h1 className="font-display mt-3 text-4xl font-normal tracking-tight sm:text-5xl">
          {autoApproved ? '注册成功' : '申请已提交'}
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-[#6F6F6F]">
          {submittedMessage}
        </p>
        <p className="mt-3 text-sm leading-relaxed text-[#6F6F6F]">
          {autoApproved
            ? '用刚才填的用户名和密码登录就能发文了。'
            : '等待管理员审核通过后即可登录。'}
        </p>
        <Button
          asChild
          className="mt-8 h-11 w-full rounded-full bg-black text-sm text-white hover:scale-[1.02]"
        >
          <Link to="/login">
            去登录
            <span className="en-label ml-2 hidden sm:inline">Sign in</span>
          </Link>
        </Button>
      </div>
    );
  }

  const submitting = submitMutation.isPending || form.formState.isSubmitting;
  const emailRequired = accountTypeValue === 'creator';

  return (
    <div className="mx-auto max-w-md px-6 py-16 sm:py-24">
      <p className="eyebrow">{resubmitMode ? 'Resubmit' : 'Join us'}</p>
      <h1 className="font-display mt-3 text-4xl font-normal tracking-tight sm:text-5xl">
        {resubmitMode ? '重新提交注册' : '注册账号'}
      </h1>
      <p className="mt-4 text-sm leading-relaxed text-[#6F6F6F]">
        {resubmitMode
          ? '账号曾被驳回，可修改资料后重新提交审核；需填写原密码验证身份。'
          : '创建你的账号，开始为时代周三写稿。填班级发的邀请码（XMYZ03xx），提交即刻通过，不用等审核。'}
      </p>

      <Form {...form}>
        <form
          noValidate
          onSubmit={form.handleSubmit(onSubmit)}
          className="mt-10 space-y-6"
        >
          {resubmitMode ? (
            <div className="grid gap-2">
              <Label htmlFor="resubmit-username">用户名</Label>
              <Input
                id="resubmit-username"
                value={resubmitUsername}
                readOnly
                aria-readonly="true"
                className="rounded-lg border-black/15 bg-black/[0.03] text-black"
              />
            </div>
          ) : (
            <FormField
              control={form.control}
              name="inviteCode"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    邀请码{' '}
                    <span aria-hidden="true" className="text-[#6F6F6F]">
                      *
                    </span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      placeholder="请输入邀请码"
                      autoComplete="off"
                      className="rounded-lg border-black/15 bg-white tracking-wide"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    由管理员生成，设有使用次数与有效期。
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}

          {resubmitMode ? (
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    原密码（用于验证身份）{' '}
                    <span aria-hidden="true" className="text-[#6F6F6F]">
                      *
                    </span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      type="password"
                      autoComplete="current-password"
                      placeholder="请输入注册时使用的密码"
                      className="rounded-lg border-black/15 bg-white"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          ) : null}

          <FormField
            control={form.control}
            name="accountType"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  账户类型{' '}
                  <span aria-hidden="true" className="text-[#6F6F6F]">
                    *
                  </span>
                </FormLabel>
                <FormControl>
                  <div
                    role="radiogroup"
                    aria-label="账户类型"
                    className="flex flex-wrap gap-2"
                  >
                    {ACCOUNT_TYPES.map((type: AccountType) => {
                      const checked = field.value === type;
                      return (
                        <button
                          key={type}
                          type="button"
                          role="radio"
                          aria-checked={checked}
                          onClick={() => field.onChange(type)}
                          onBlur={field.onBlur}
                          className={cn(
                            'inline-flex items-center rounded-full border px-4 py-2 text-sm transition-colors',
                            checked
                              ? 'border-black bg-black text-white'
                              : 'border-black/15 text-[#6F6F6F] hover:border-black/40 hover:text-black',
                          )}
                        >
                          {ACCOUNT_TYPE_LABELS[type]}
                        </button>
                      );
                    })}
                  </div>
                </FormControl>
                <FormDescription>
                  {accountTypeValue === 'creator'
                    ? '创作账户可以创建笔名、申请子刊并投稿文章。'
                    : '浏览账户可以阅读、点赞和评论，不能投稿。'}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                  <FormLabel>
                    联系邮箱{emailRequired ? ' ' : ''}
                    {emailRequired ? (
                      <span aria-hidden="true" className="text-[#6F6F6F]">
                        *
                      </span>
                    ) : null}
                    <span className="en-label ml-2 hidden sm:inline">Email</span>
                  </FormLabel>
                <FormControl>
                  <Input
                    type="email"
                    autoComplete="email"
                    placeholder="name@example.com"
                    className="rounded-lg border-black/15 bg-white"
                    {...field}
                  />
                </FormControl>
                <FormDescription>
                  创作账户需填写联系邮箱，将展示在你的个人主页
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          {!resubmitMode ? (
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
                  </FormLabel>
                  <FormControl>
                    <Input
                      autoComplete="username"
                      placeholder="3-20 位字母、数字或下划线"
                      className="rounded-lg border-black/15 bg-white"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    登录时使用，注册后不可修改。
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          ) : null}

          <FormField
            control={form.control}
            name="nickname"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  显示名{' '}
                  <span aria-hidden="true" className="text-[#6F6F6F]">
                    *
                  </span>
                  <span className="en-label ml-2 hidden sm:inline">Display name</span>
                </FormLabel>
                <FormControl>
                  <Input
                    placeholder="导航与个人主页上显示的名字"
                    maxLength={20}
                    className="rounded-lg border-black/15 bg-white"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {!resubmitMode ? (
            <>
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
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        autoComplete="new-password"
                        placeholder="6-32 位密码"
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
                name="confirmPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      确认密码{' '}
                      <span aria-hidden="true" className="text-[#6F6F6F]">
                        *
                      </span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        autoComplete="new-password"
                        placeholder="请再次输入密码"
                        className="rounded-lg border-black/15 bg-white"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </>
          ) : null}

          <Button
            type="submit"
            className="h-11 w-full rounded-full bg-black text-sm text-white hover:scale-[1.02]"
            disabled={submitting}
          >
            {submitting
              ? resubmitMode
                ? '提交中…'
                : '注册中…'
              : resubmitMode
                ? '重新提交注册'
                : '提交注册'}
            <span className="en-label ml-2 hidden sm:inline">
              {resubmitMode ? 'Resubmit' : 'Create account'}
            </span>
          </Button>
        </form>
      </Form>

      <p className="mt-8 text-sm text-[#6F6F6F]">
        {resubmitMode ? '已经可以登录了？' : '已有账号？'}
        <Link
          to={`/login${redirectTo !== '/' ? `?redirect=${encodeURIComponent(redirectTo)}` : ''}`}
          className="ml-1.5 text-black underline decoration-1 underline-offset-4 hover:decoration-2"
        >
          去登录
          <span className="en-label ml-1.5 hidden sm:inline">Sign in</span>
        </Link>
      </p>
    </div>
  );
};

export default RegisterPage;
