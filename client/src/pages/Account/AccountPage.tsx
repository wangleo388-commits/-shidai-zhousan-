import { useEffect, useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { toast } from 'sonner';
import {
  ACCOUNT_TYPE_LABELS,
  USER_STATUS_LABELS,
  type ChangePasswordRequest,
  type UpdateProfileRequest,
} from '@shared/api.interface';
import { authApi } from '@client/src/api';
import { PageHeader } from '@client/src/components/PageHeader';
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
import { Skeleton } from '@client/src/components/ui/skeleton';
import { Switch } from '@client/src/components/ui/switch';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { useAuth } from '@client/src/lib/auth';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const buildProfileSchema = (accountType: 'browse' | 'creator') =>
  z.object({
    nickname: z
      .string()
      .trim()
      .min(1, '请输入显示名')
      .max(20, '显示名最多 20 个字符'),
    email: z
      .string()
      .trim()
      .refine(
        (value) => value === '' || EMAIL_RE.test(value),
        '请输入正确的邮箱地址',
      )
      .refine(
        (value) => accountType !== 'creator' || value.length > 0,
        '创作账户需填写联系邮箱',
      ),
    contactInfo: z.string().trim().max(120, '联系方式最多 120 个字符'),
    showEmail: z.boolean(),
    showContact: z.boolean(),
  });

type ProfileValues = z.infer<ReturnType<typeof buildProfileSchema>>;

const passwordSchema = z
  .object({
    oldPassword: z.string().min(1, '请输入原密码'),
    newPassword: z.string().min(6, '新密码至少 6 位').max(32, '新密码最多 32 位'),
    confirmPassword: z.string().min(1, '请再次输入新密码'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: '两次输入的新密码不一致',
    path: ['confirmPassword'],
  });

type PasswordValues = z.infer<typeof passwordSchema>;

const getErrorStatus = (error: unknown): number | undefined => {
  if (typeof error !== 'object' || error === null) return undefined;
  return (error as { response?: { status?: number } }).response?.status;
};

const AccountPage = () => {
  const { user, loading, logout, updateProfile } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [loggingOut, setLoggingOut] = useState<boolean>(false);

  const accountType = user?.accountType ?? 'browse';
  const profileSchema = useMemo(
    () => buildProfileSchema(accountType),
    [accountType],
  );
  const profileForm = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      nickname: '',
      email: '',
      contactInfo: '',
      showEmail: true,
      showContact: true,
    },
  });
  const { reset: resetProfileForm } = profileForm;

  const passwordForm = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      oldPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });
  const { reset: resetPasswordForm } = passwordForm;

  useEffect(() => {
    if (user) {
      resetProfileForm({
        nickname: user.nickname,
        email: user.email,
        contactInfo: user.contactInfo,
        showEmail: user.showEmail,
        showContact: user.showContact,
      });
    }
  }, [user, resetProfileForm]);

  const redirectToLogin = () => {
    logout();
    navigate('/login?redirect=%2Faccount', { replace: true });
  };

  const profileMutation = useMutation({
    mutationFn: (request: UpdateProfileRequest) => updateProfile(request),
    retry: false,
    onSuccess: () => {
      toast.success('资料已保存');
      if (user) {
        queryClient.invalidateQueries({
          queryKey: ['user-profile', user.id],
        });
      }
    },
    onError: (error: unknown) => {
      if (getErrorStatus(error) === 401) {
        redirectToLogin();
        return;
      }
      toast.error(getApiErrorMessage(error, '资料保存失败，请稍后重试'));
    },
  });

  const passwordMutation = useMutation({
    mutationFn: (request: ChangePasswordRequest) =>
      authApi.changePassword(request),
    retry: false,
    onSuccess: () => {
      toast.success('密码已修改');
      resetPasswordForm({
        oldPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
    },
    onError: (error: unknown) => {
      if (getErrorStatus(error) === 401) {
        redirectToLogin();
        return;
      }
      toast.error(
        getApiErrorMessage(error, '密码修改失败，请检查原密码是否正确'),
      );
    },
  });

  const onProfileSubmit: SubmitHandler<ProfileValues> = (values) => {
    const request: UpdateProfileRequest = {
      nickname: values.nickname.trim(),
      email: values.email.trim(),
      contactInfo: values.contactInfo.trim(),
      showEmail: values.showEmail,
      showContact: values.showContact,
    };
    profileMutation.mutate(request);
  };

  const onPasswordSubmit: SubmitHandler<PasswordValues> = (values) => {
    const request: ChangePasswordRequest = {
      oldPassword: values.oldPassword,
      newPassword: values.newPassword,
    };
    passwordMutation.mutate(request);
  };

  const handleLogout = () => {
    setLoggingOut(true);
    logout();
    navigate('/', { replace: true });
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-6 py-12 sm:px-8 sm:py-16">
        <div className="border-b border-black/10 pb-8">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="mt-4 h-10 w-48" />
          <Skeleton className="mt-4 h-4 w-80" />
        </div>
        <div className="mt-12 grid gap-12 lg:grid-cols-2">
          {Array.from({ length: 2 }).map((_, index) => (
            <div key={index}>
              <Skeleton className="h-7 w-28" />
              <Skeleton className="mt-3 h-4 w-64" />
              <Skeleton className="mt-6 h-10 w-full" />
              <Skeleton className="mt-5 h-10 w-full" />
              <Skeleton className="mt-6 h-10 w-32 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!user) {
    if (loggingOut) return null;
    return <Navigate to="/login?redirect=%2Faccount" replace />;
  }

  const description = `@${user.username} · ${ACCOUNT_TYPE_LABELS[user.accountType]} · ${USER_STATUS_LABELS[user.status]} · ${user.email || '未填写邮箱'}`;
  const profileSubmitting =
    profileMutation.isPending || profileForm.formState.isSubmitting;
  const passwordSubmitting =
    passwordMutation.isPending || passwordForm.formState.isSubmitting;

  return (
    <div className="mx-auto max-w-5xl px-6 py-12 sm:px-8 sm:py-16">
      <PageHeader
        kicker="Account · Settings"
        title="账号设置"
        description={description}
        actions={
          <>
            <Button
              asChild
              variant="outline"
              className="rounded-full border-black/15"
            >
              <Link to="/mine">我的文章</Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="rounded-full border-black/15"
            >
              <Link to="/pen-names">我的笔名</Link>
            </Button>
            {user.role === 'admin' ? (
              <Button
                asChild
                variant="outline"
                className="rounded-full border-black/15"
              >
                <Link to="/admin">管理员后台</Link>
              </Button>
            ) : null}
            <Button
              asChild
              variant="outline"
              className="rounded-full border-black/15"
            >
              <Link to={`/users/${user.id}`}>
                我的个人主页
                <span className="en-label ml-1.5 hidden lg:inline">
                  My profile
                </span>
              </Link>
            </Button>
          </>
        }
      />

      <div className="mt-12 grid gap-12 lg:grid-cols-2">
        <section aria-label="个人资料">
          <p className="eyebrow">Profile</p>
          <h2 className="font-display mt-2 text-2xl font-normal tracking-tight">
            个人资料
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#6F6F6F]">
            显示名会出现在导航、个人主页与账号信息里；邮箱和联系方式默认展示在公开主页，可分别隐藏。
          </p>
          <Form {...profileForm}>
            <form
              noValidate
              onSubmit={profileForm.handleSubmit(onProfileSubmit)}
              className="mt-6 space-y-5"
            >
              <FormField
                control={profileForm.control}
                name="nickname"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      显示名{' '}
                      <span aria-hidden="true" className="text-[#6F6F6F]">
                        *
                      </span>
                      <span className="en-label ml-2 hidden sm:inline">
                        Display name
                      </span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        placeholder="1-20 个字符"
                        maxLength={20}
                        className="rounded-lg border-black/15 bg-white"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={profileForm.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      联系邮箱{' '}
                      {user.accountType === 'creator' ? (
                        <span aria-hidden="true" className="text-[#6F6F6F]">
                          *
                        </span>
                      ) : null}
                      <span className="en-label ml-2 hidden sm:inline">
                        Email
                      </span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        placeholder="name@example.com"
                        className="rounded-lg border-black/15 bg-white"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      {user.accountType === 'creator'
                        ? '创作账户必须填写联系邮箱。'
                        : '浏览账户可以先留空，之后随时补充。'}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={profileForm.control}
                name="contactInfo"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      联系方式
                      <span className="en-label ml-2 hidden sm:inline">
                        Contact
                      </span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        autoComplete="off"
                        placeholder="微信 / QQ / 手机等，自行填写"
                        maxLength={120}
                        className="rounded-lg border-black/15 bg-white"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      不限制格式，可填写你愿意公开的联系方式。
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={profileForm.control}
                name="showEmail"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between gap-4 rounded-lg border border-black/10 px-4 py-3">
                    <div>
                      <FormLabel>
                        在公开主页显示邮箱
                        <span className="en-label ml-2 hidden sm:inline">
                          Show email
                        </span>
                      </FormLabel>
                      <p className="mt-1 text-xs text-[#6F6F6F]">
                        关闭后其他人看不到你的邮箱。
                      </p>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        onBlur={field.onBlur}
                        ref={field.ref}
                        name={field.name}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={profileForm.control}
                name="showContact"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between gap-4 rounded-lg border border-black/10 px-4 py-3">
                    <div>
                      <FormLabel>
                        在公开主页显示联系方式
                        <span className="en-label ml-2 hidden sm:inline">
                          Show contact
                        </span>
                      </FormLabel>
                      <p className="mt-1 text-xs text-[#6F6F6F]">
                        关闭后其他人看不到你的联系方式。
                      </p>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        onBlur={field.onBlur}
                        ref={field.ref}
                        name={field.name}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              <Button
                type="submit"
                className="rounded-full bg-black px-6 text-sm text-white hover:scale-[1.03]"
                disabled={profileSubmitting}
              >
                {profileSubmitting ? '保存中…' : '保存资料'}
                <span className="en-label ml-2 hidden sm:inline">
                  Save profile
                </span>
              </Button>
            </form>
          </Form>
        </section>

        <section aria-label="修改密码">
          <p className="eyebrow">Security</p>
          <h2 className="font-display mt-2 text-2xl font-normal tracking-tight">
            修改密码
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#6F6F6F]">
            修改密码需要验证原密码，新密码为 6-32 位。
          </p>
          <Form {...passwordForm}>
            <form
              noValidate
              onSubmit={passwordForm.handleSubmit(onPasswordSubmit)}
              className="mt-6 space-y-5"
            >
              <FormField
                control={passwordForm.control}
                name="oldPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      原密码{' '}
                      <span aria-hidden="true" className="text-[#6F6F6F]">
                        *
                      </span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        autoComplete="current-password"
                        placeholder="请输入原密码"
                        className="rounded-lg border-black/15 bg-white"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={passwordForm.control}
                name="newPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      新密码{' '}
                      <span aria-hidden="true" className="text-[#6F6F6F]">
                        *
                      </span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        autoComplete="new-password"
                        placeholder="6-32 位新密码"
                        className="rounded-lg border-black/15 bg-white"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={passwordForm.control}
                name="confirmPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      确认新密码{' '}
                      <span aria-hidden="true" className="text-[#6F6F6F]">
                        *
                      </span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        autoComplete="new-password"
                        placeholder="请再次输入新密码"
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
                className="rounded-full bg-black px-6 text-sm text-white hover:scale-[1.03]"
                disabled={passwordSubmitting}
              >
                {passwordSubmitting ? '提交中…' : '修改密码'}
                <span className="en-label ml-2 hidden sm:inline">
                  Update password
                </span>
              </Button>
            </form>
          </Form>
        </section>
      </div>

      <div className="mt-12 border-t border-black/10 pt-8">
        <Button
          type="button"
          variant="outline"
          className="rounded-full border-black/15"
          onClick={handleLogout}
          disabled={loggingOut}
        >
          退出登录
          <span className="en-label ml-2 hidden sm:inline">Sign out</span>
        </Button>
      </div>
    </div>
  );
};

export default AccountPage;
