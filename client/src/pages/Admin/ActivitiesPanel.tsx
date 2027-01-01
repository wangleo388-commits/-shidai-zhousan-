import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type SubmitHandler } from 'react-hook-form';
import { z } from 'zod';
import { RefreshCw, Users, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  ACTIVITY_APPLY_ROLE_LABELS,
  ACTIVITY_STATUSES,
  ACTIVITY_STATUS_LABELS,
  type ActivityAwardItem,
  type ActivityItem,
  type ActivitySignupItem,
  type ActivityStatus,
  type AdminPenNameItem,
  type AwardActivityRequest,
  type CreateActivityRequest,
} from '@shared/api.interface';
import { adminApi } from '@client/src/api';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@client/src/components/ui/alert-dialog';
import { Button } from '@client/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@client/src/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@client/src/components/ui/form';
import { Input } from '@client/src/components/ui/input';
import { Label } from '@client/src/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@client/src/components/ui/radio-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@client/src/components/ui/select';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { Textarea } from '@client/src/components/ui/textarea';
import { getApiErrorMessage } from '@client/src/lib/api-error';
import { useAuth } from '@client/src/lib/auth';
import { formatDateTime } from '@client/src/lib/format';

const DATE_TIME_PATTERN = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/;

const parseLocalDateTime = (value: string): Date | null => {
  if (!DATE_TIME_PATTERN.test(value)) return null;
  const date = new Date(value.replace(' ', 'T'));
  return Number.isNaN(date.getTime()) ? null : date;
};

const isIntegerInRange = (text: string, min: number, max: number): boolean => {
  if (!/^\d+$/.test(text)) return false;
  const value = Number(text);
  return Number.isInteger(value) && value >= min && value <= max;
};

const dateTimeField = z
  .string()
  .trim()
  .refine(
    (text) => parseLocalDateTime(text) !== null,
    '请输入有效时间，格式 YYYY-MM-DD HH:mm',
  );

const activitySchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, '请输入活动标题')
      .max(80, '标题最多 80 字'),
    description: z.string().trim().max(2000, '说明最多 2000 字'),
    startAt: dateTimeField,
    endAt: dateTimeField,
    participationPoints: z
      .string()
      .trim()
      .refine(
        (text) => isIntegerInRange(text, 0, 1000),
        '请输入 0-1000 的整数',
      ),
    excellencePoints: z
      .string()
      .trim()
      .refine(
        (text) => isIntegerInRange(text, 0, 1000),
        '请输入 0-1000 的整数',
      ),
    status: z.enum(ACTIVITY_STATUSES),
  })
  .superRefine((values, ctx) => {
    const start = parseLocalDateTime(values.startAt);
    const end = parseLocalDateTime(values.endAt);
    if (start && end && end.getTime() <= start.getTime()) {
      ctx.addIssue({
        code: 'custom',
        path: ['endAt'],
        message: '结束时间需晚于开始时间',
      });
    }
  });

type ActivityValues = z.input<typeof activitySchema>;

const ACTIVITY_DEFAULT_VALUES: ActivityValues = {
  title: '',
  description: '',
  startAt: '',
  endAt: '',
  participationPoints: '0',
  excellencePoints: '0',
  status: 'ongoing',
};

const awardSchema = z.object({
  penNameId: z.string().min(1, '请选择笔名'),
  points: z
    .string()
    .trim()
    .refine((text) => isIntegerInRange(text, 1, 1000), '请输入 1-1000 的整数'),
  note: z.string().trim().max(100, '备注最多 100 字'),
});

type AwardValues = z.input<typeof awardSchema>;

const AWARD_DEFAULT_VALUES: AwardValues = {
  penNameId: '',
  points: '',
  note: '',
};

interface HttpErrorShape {
  response?: { status?: number };
}

const getErrorStatus = (error: unknown): number | undefined => {
  if (typeof error !== 'object' || error === null) return undefined;
  const shape = error as HttpErrorShape;
  return typeof shape.response?.status === 'number'
    ? shape.response.status
    : undefined;
};

interface AwardDialogProps {
  activity: ActivityItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  penNames: AdminPenNameItem[];
  penNamesLoading: boolean;
  onUnauthorized: (error: unknown) => boolean;
}

const AwardDialog = ({
  activity,
  open,
  onOpenChange,
  penNames,
  penNamesLoading,
  onUnauthorized,
}: AwardDialogProps) => {
  const queryClient = useQueryClient();
  const form = useForm<AwardValues>({
    resolver: zodResolver(awardSchema),
    defaultValues: AWARD_DEFAULT_VALUES,
  });
  const { reset } = form;

  useEffect(() => {
    if (open) reset(AWARD_DEFAULT_VALUES);
  }, [open, reset]);

  const awardMutation = useMutation({
    mutationFn: (input: { activityId: string; body: AwardActivityRequest }) =>
      adminApi.awardActivity(input.activityId, input.body),
    retry: false,
    onSuccess: () => {
      toast.success('积分已发放');
      queryClient.invalidateQueries({ queryKey: ['admin', 'activities'] });
      queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
      onOpenChange(false);
    },
    onError: (error: unknown) => {
      if (onUnauthorized(error)) return;
      toast.error(getApiErrorMessage(error, '发放积分失败，请稍后重试'));
    },
  });

  const onSubmit: SubmitHandler<AwardValues> = (values) => {
    if (!activity) return;
    const note = values.note.trim();
    const body: AwardActivityRequest = {
      penNameId: values.penNameId,
      points: Number(values.points),
      ...(note ? { note } : {}),
    };
    awardMutation.mutate({ activityId: activity.id, body });
  };

  const hasPenNames = penNames.length > 0;
  const submitDisabled =
    !hasPenNames || penNamesLoading || awardMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-lg shadow-none">
        <DialogHeader>
          <DialogTitle className="font-display text-xl font-normal">
            发放积分
          </DialogTitle>
          <DialogDescription>
            {activity
              ? `为笔名发放活动「${activity.title}」的积分，发放后会立即计入创作榜。`
              : '为笔名发放活动积分。'}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            noValidate
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-5"
          >
            <FormField
              control={form.control}
              name="penNameId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    笔名{' '}
                    <span aria-hidden="true" className="text-[#6F6F6F]">
                      *
                    </span>
                  </FormLabel>
                  <Select
                    value={field.value}
                    onValueChange={field.onChange}
                    disabled={!hasPenNames || penNamesLoading}
                  >
                    <FormControl>
                      <SelectTrigger
                        ref={field.ref}
                        onBlur={field.onBlur}
                        className="w-full rounded-lg border-black/15 bg-white"
                      >
                        <SelectValue
                          placeholder={
                            penNamesLoading
                              ? '加载笔名中…'
                              : hasPenNames
                                ? '选择要发放积分的笔名'
                                : '暂无可用笔名'
                          }
                        />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {penNames.map((penName: AdminPenNameItem) => (
                        <SelectItem key={penName.id} value={penName.id}>
                          {penName.name}（{penName.ownerNickname}）
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {!penNamesLoading && !hasPenNames ? (
                    <p className="text-xs text-[#6F6F6F]">
                      暂无可用笔名，请先有创作账户创建笔名后再发放积分。
                    </p>
                  ) : null}
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="points"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    积分{' '}
                    <span aria-hidden="true" className="text-[#6F6F6F]">
                      *
                    </span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="例如：5"
                      className="tnum rounded-lg border-black/15 bg-white"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="note"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>备注</FormLabel>
                  <FormControl>
                    <Input
                      maxLength={100}
                      autoComplete="off"
                      placeholder="例如：优秀奖（可选）"
                      className="rounded-lg border-black/15 bg-white"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="rounded-full border-black/15"
                onClick={() => onOpenChange(false)}
              >
                取消
              </Button>
              <Button
                type="submit"
                disabled={submitDisabled}
                className="rounded-full bg-black px-6 py-2.5 text-sm text-white transition-transform hover:scale-[1.03]"
              >
                {awardMutation.isPending ? '发放中…' : '确认发放'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};

export const ActivitiesPanel = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [pendingStatusId, setPendingStatusId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ActivityItem | null>(null);
  const [awardTarget, setAwardTarget] = useState<ActivityItem | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<ActivityAwardItem | null>(
    null,
  );
  const [rosterTarget, setRosterTarget] = useState<ActivityItem | null>(null);
  const [removeSignupTarget, setRemoveSignupTarget] =
    useState<ActivitySignupItem | null>(null);

  const form = useForm<ActivityValues>({
    resolver: zodResolver(activitySchema),
    defaultValues: ACTIVITY_DEFAULT_VALUES,
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin', 'activities'],
    queryFn: () => adminApi.listActivities(),
  });

  const penNamesQuery = useQuery({
    queryKey: ['admin', 'pen-names'],
    queryFn: () => adminApi.listAdminPenNames(),
  });

  const rosterQuery = useQuery({
    queryKey: ['admin', 'activity-signups', rosterTarget?.id],
    queryFn: () => adminApi.listActivitySignups(rosterTarget!.id),
    enabled: rosterTarget !== null,
  });

  const handleUnauthorized = (mutationError: unknown): boolean => {
    if (getErrorStatus(mutationError) !== 401) return false;
    logout();
    navigate('/login?redirect=%2Fadmin');
    return true;
  };

  const createMutation = useMutation({
    mutationFn: (body: CreateActivityRequest) =>
      adminApi.createActivity(body),
    retry: false,
    onSuccess: () => {
      toast.success('活动已发布');
      queryClient.invalidateQueries({ queryKey: ['admin', 'activities'] });
      queryClient.invalidateQueries({ queryKey: ['activities'] });
      form.reset(ACTIVITY_DEFAULT_VALUES);
    },
    onError: (mutationError: unknown) => {
      if (handleUnauthorized(mutationError)) return;
      toast.error(getApiErrorMessage(mutationError, '发布活动失败，请稍后重试'));
    },
  });

  const statusMutation = useMutation({
    mutationFn: (input: { id: string; status: ActivityStatus }) =>
      adminApi.updateActivity(input.id, { status: input.status }),
    retry: false,
    onMutate: (input: { id: string; status: ActivityStatus }) => {
      setPendingStatusId(input.id);
    },
    onSuccess: (_updated, input) => {
      toast.success(
        input.status === 'ended' ? '活动已设为已结束' : '活动已设为进行中',
      );
      queryClient.invalidateQueries({ queryKey: ['admin', 'activities'] });
      queryClient.invalidateQueries({ queryKey: ['activities'] });
    },
    onError: (mutationError: unknown) => {
      if (handleUnauthorized(mutationError)) return;
      toast.error(getApiErrorMessage(mutationError, '操作失败，请稍后重试'));
    },
    onSettled: () => {
      setPendingStatusId(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminApi.deleteActivity(id),
    retry: false,
    onSuccess: () => {
      toast.success('活动已删除');
      setDeleteTarget(null);
      queryClient.invalidateQueries({ queryKey: ['admin', 'activities'] });
      queryClient.invalidateQueries({ queryKey: ['activities'] });
      queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
    },
    onError: (mutationError: unknown) => {
      if (handleUnauthorized(mutationError)) return;
      toast.error(getApiErrorMessage(mutationError, '删除活动失败，请稍后重试'));
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (id: string) => adminApi.deleteActivityAward(id),
    retry: false,
    onSuccess: () => {
      toast.success('积分发放已撤销');
      setRevokeTarget(null);
      queryClient.invalidateQueries({ queryKey: ['admin', 'activities'] });
      queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
    },
    onError: (mutationError: unknown) => {
      if (handleUnauthorized(mutationError)) return;
      toast.error(getApiErrorMessage(mutationError, '撤销失败，请稍后重试'));
    },
  });

  const removeSignupMutation = useMutation({
    mutationFn: (id: string) => adminApi.deleteActivitySignup(id),
    retry: false,
    onSuccess: () => {
      toast.success('报名记录已移除');
      setRemoveSignupTarget(null);
      queryClient.invalidateQueries({
        queryKey: ['admin', 'activity-signups'],
      });
      queryClient.invalidateQueries({ queryKey: ['admin', 'activities'] });
      queryClient.invalidateQueries({ queryKey: ['activities'] });
    },
    onError: (mutationError: unknown) => {
      if (handleUnauthorized(mutationError)) return;
      toast.error(getApiErrorMessage(mutationError, '移除失败，请稍后重试'));
    },
  });

  const onSubmit: SubmitHandler<ActivityValues> = (values) => {
    const start = parseLocalDateTime(values.startAt);
    const end = parseLocalDateTime(values.endAt);
    if (!start || !end) return;
    const request: CreateActivityRequest = {
      title: values.title.trim(),
      description: values.description.trim(),
      startAt: start.toISOString(),
      endAt: end.toISOString(),
      status: values.status,
      participationPoints: Number(values.participationPoints),
      excellencePoints: Number(values.excellencePoints),
    };
    createMutation.mutate(request);
  };

  const items = data?.items ?? [];
  const penNames = penNamesQuery.data?.items ?? [];

  return (
    <div className="space-y-10">
      <section aria-labelledby="activity-create-heading">
        <h2
          id="activity-create-heading"
          className="font-display text-2xl tracking-tight text-black"
        >
          发布活动
        </h2>
        <p className="mt-2 text-sm text-[#6F6F6F]">
          活动会展示在活动页，管理员可为参与与优秀作品发放积分。
        </p>

        <Form {...form}>
          <form
            noValidate
            onSubmit={form.handleSubmit(onSubmit)}
            className="mt-6 space-y-5"
          >
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    活动标题{' '}
                    <span aria-hidden="true" className="text-[#6F6F6F]">
                      *
                    </span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      autoComplete="off"
                      placeholder="例如：春季征文"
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
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>活动说明</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={4}
                      placeholder="活动规则与说明（可选）"
                      className="min-h-24 rounded-lg border-black/15 bg-white"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="startAt"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      开始时间{' '}
                      <span aria-hidden="true" className="text-[#6F6F6F]">
                        *
                      </span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="text"
                        autoComplete="off"
                        placeholder="YYYY-MM-DD HH:mm"
                        className="tnum rounded-lg border-black/15 bg-white"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="endAt"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      结束时间{' '}
                      <span aria-hidden="true" className="text-[#6F6F6F]">
                        *
                      </span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="text"
                        autoComplete="off"
                        placeholder="YYYY-MM-DD HH:mm"
                        className="tnum rounded-lg border-black/15 bg-white"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="participationPoints"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>参与奖积分</FormLabel>
                    <FormControl>
                      <Input
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder="0"
                        className="tnum rounded-lg border-black/15 bg-white"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="excellencePoints"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>优秀奖积分</FormLabel>
                    <FormControl>
                      <Input
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder="0"
                        className="tnum rounded-lg border-black/15 bg-white"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>活动状态</FormLabel>
                  <FormControl>
                    <RadioGroup
                      value={field.value}
                      onValueChange={field.onChange}
                      className="flex flex-wrap gap-6"
                    >
                      {ACTIVITY_STATUSES.map((status: ActivityStatus) => (
                        <div key={status} className="flex items-center gap-2">
                          <RadioGroupItem
                            value={status}
                            id={`activity-status-${status}`}
                          />
                          <Label
                            htmlFor={`activity-status-${status}`}
                            className="cursor-pointer"
                          >
                            {ACTIVITY_STATUS_LABELS[status]}
                          </Label>
                        </div>
                      ))}
                    </RadioGroup>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="pt-1">
              <Button
                type="submit"
                disabled={createMutation.isPending}
                className="rounded-full bg-black px-6 py-2.5 text-sm text-white transition-transform hover:scale-[1.03]"
              >
                {createMutation.isPending ? '发布中…' : '发布活动'}
              </Button>
            </div>
          </form>
        </Form>
      </section>

      <section aria-labelledby="activity-list-heading">
        <h2
          id="activity-list-heading"
          className="font-display text-2xl tracking-tight text-black"
        >
          活动列表
        </h2>

        <div className="mt-4 border-t border-black/10">
          {isLoading ? (
            <ul>
              {[0, 1].map((row) => (
                <li key={row} className="border-b border-black/10 py-6">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="mt-3 h-7 w-1/2" />
                  <Skeleton className="mt-3 h-3 w-64" />
                  <Skeleton className="mt-2 h-3 w-56" />
                </li>
              ))}
            </ul>
          ) : isError ? (
            <div className="border-l-2 border-black py-6 pl-4">
              <p className="text-sm text-black">
                {getApiErrorMessage(error, '活动加载失败，请稍后重试')}
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4 rounded-full border-black/15"
                onClick={() => refetch()}
              >
                <RefreshCw className="size-3.5" />
                重试
              </Button>
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-lg border border-dashed border-black/15 px-6 py-14 text-center">
              <p className="font-display text-xl tracking-tight text-black">
                还没有活动
              </p>
              <p className="mt-2 text-sm text-[#6F6F6F]">
                发布第一个活动后，会显示在活动页。
              </p>
            </div>
          ) : (
            <ul>
              {items.map((activity: ActivityItem) => {
                const isPending = pendingStatusId === activity.id;
                const nextStatus: ActivityStatus =
                  activity.status === 'ongoing' ? 'ended' : 'ongoing';
                return (
                  <li
                    key={activity.id}
                    className="border-b border-black/10 py-6 transition-colors hover:bg-black/[0.02]"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                      <div className="min-w-0">
                        <p className="text-xs">
                          <span
                            className={
                              activity.status === 'ongoing'
                                ? 'text-black'
                                : 'text-[#6F6F6F]'
                            }
                          >
                            {ACTIVITY_STATUS_LABELS[activity.status]}
                          </span>
                        </p>
                        <h3 className="font-display mt-2 text-2xl leading-snug tracking-tight text-black">
                          {activity.title}
                        </h3>
                        <p className="tnum mt-2 text-xs text-[#6F6F6F]">
                          {formatDateTime(activity.startAt)} –{' '}
                          {formatDateTime(activity.endAt)}
                        </p>
                        <p className="tnum mt-1 text-xs text-[#6F6F6F]">
                          参与奖 {activity.participationPoints} 分 · 优秀奖{' '}
                          {activity.excellencePoints} 分
                        </p>
                        {activity.description ? (
                          <p className="mt-3 text-sm leading-relaxed whitespace-pre-wrap text-[#6F6F6F]">
                            {activity.description}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="rounded-full border-black/15 px-4 py-1.5 text-xs"
                          disabled={isPending}
                          aria-label={`将活动《${activity.title}》${activity.status === 'ongoing' ? '设为已结束' : '设为进行中'}`}
                          onClick={() =>
                            statusMutation.mutate({
                              id: activity.id,
                              status: nextStatus,
                            })
                          }
                        >
                          {isPending
                            ? '处理中…'
                            : activity.status === 'ongoing'
                              ? '设为已结束'
                              : '设为进行中'}
                        </Button>
                        <button
                          type="button"
                          aria-label={`查看活动《${activity.title}》的报名名单`}
                          onClick={() => setRosterTarget(activity)}
                          className="inline-flex items-center gap-1 whitespace-nowrap text-black underline decoration-1 underline-offset-4 transition-colors hover:text-[#6F6F6F]"
                        >
                          <Users className="size-3.5" />
                          报名/申请
                        </button>
                        <button
                          type="button"
                          aria-label={`为活动《${activity.title}》发放积分`}
                          onClick={() => setAwardTarget(activity)}
                          className="whitespace-nowrap text-black underline decoration-1 underline-offset-4 transition-colors hover:text-[#6F6F6F]"
                        >
                          发放积分
                        </button>
                        <button
                          type="button"
                          aria-label={`删除活动《${activity.title}》`}
                          onClick={() => setDeleteTarget(activity)}
                          className="whitespace-nowrap text-black underline decoration-1 underline-offset-4 transition-colors hover:text-[#6F6F6F]"
                        >
                          删除活动
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 border-t border-black/10 pt-3">
                      <p className="eyebrow">
                        已发放积分 · Awarded points
                      </p>
                      {activity.awards.length === 0 ? (
                        <p className="mt-2 text-xs text-[#6F6F6F]">
                          还没有发放记录。
                        </p>
                      ) : (
                        <ul className="mt-2 space-y-2">
                          {activity.awards.map((award: ActivityAwardItem) => (
                            <li
                              key={award.id}
                              className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-xs text-[#6F6F6F]"
                            >
                              <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
                                <span className="text-sm text-black">
                                  {award.penName}
                                </span>
                                <span className="tnum font-medium text-black">
                                  +{award.points} 分
                                </span>
                                {award.note ? (
                                  <span className="break-words">
                                    {award.note}
                                  </span>
                                ) : null}
                                <span className="tnum">
                                  {formatDateTime(award.createdAt)}
                                </span>
                              </div>
                              <button
                                type="button"
                                aria-label={`撤销 ${award.penName} 的 ${award.points} 分`}
                                onClick={() => setRevokeTarget(award)}
                                className="whitespace-nowrap text-black underline decoration-1 underline-offset-4 transition-colors hover:text-[#6F6F6F]"
                              >
                                撤销
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      <AwardDialog
        activity={awardTarget}
        open={awardTarget !== null}
        onOpenChange={(open) => {
          if (!open) setAwardTarget(null);
        }}
        penNames={penNames}
        penNamesLoading={penNamesQuery.isLoading}
        onUnauthorized={handleUnauthorized}
      />

      <Dialog
        open={rosterTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRosterTarget(null);
        }}
      >
        <DialogContent className="max-h-[85dvh] max-w-2xl overflow-y-auto rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-display text-xl font-normal">
              报名 / 申请名单
            </DialogTitle>
            <DialogDescription>
              {rosterTarget
                ? `《${rosterTarget.title}》的报名与管理员、创作者申请。账号审批请前往「注册审核」与「权限管理」。`
                : ''}
            </DialogDescription>
          </DialogHeader>

          {rosterQuery.isLoading ? (
            <div className="space-y-3 py-4">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-16 w-full rounded-xl" />
              ))}
            </div>
          ) : rosterQuery.isError ? (
            <p className="py-6 text-sm text-[#6F6F6F]">
              {getApiErrorMessage(rosterQuery.error, '名单加载失败')}
            </p>
          ) : (rosterQuery.data?.items.length ?? 0) === 0 ? (
            <div className="rounded-xl border border-dashed border-black/15 px-6 py-10 text-center text-sm text-[#6F6F6F]">
              还没有人报名或提交申请。
            </div>
          ) : (
            <ul className="divide-y divide-black/10">
              {(rosterQuery.data?.items ?? []).map(
                (signup: ActivitySignupItem) => (
                  <li key={signup.id} className="py-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-black">
                            {signup.nickname || signup.username}
                          </span>
                          <span className="text-xs text-[#8a8175]">
                            @{signup.username}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs ${
                              signup.applyRole === 'admin'
                                ? 'bg-[#b03a2e]/10 text-[#b03a2e]'
                                : signup.applyRole === 'creator'
                                  ? 'bg-[#1f6b43]/10 text-[#1f6b43]'
                                  : 'bg-black/5 text-[#6F6F6F]'
                            }`}
                          >
                            {ACTIVITY_APPLY_ROLE_LABELS[signup.applyRole]}
                          </span>
                          {signup.userStatus !== 'approved' ? (
                            <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-xs text-amber-700">
                              账号{signup.userStatus === 'pending' ? '待审核' : signup.userStatus}
                            </span>
                          ) : null}
                          {signup.userRole === 'admin' ? (
                            <span className="rounded-full bg-black/10 px-2 py-0.5 text-xs text-black">
                              管理员
                            </span>
                          ) : null}
                        </div>
                        {signup.note ? (
                          <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-6 text-[#5c544a]">
                            {signup.note}
                          </p>
                        ) : null}
                        <p className="tnum mt-1 text-xs text-[#9a9084]">
                          {formatDateTime(signup.createdAt)}
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="rounded-full text-[#9a4a3d] hover:bg-[#9a4a3d]/10"
                        onClick={() => setRemoveSignupTarget(signup)}
                      >
                        <Trash2 className="size-3.5" />
                        移除
                      </Button>
                    </div>
                  </li>
                ),
              )}
            </ul>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={removeSignupTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRemoveSignupTarget(null);
        }}
      >
        <AlertDialogContent className="rounded-lg shadow-none">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-xl font-normal">
              移除报名记录
            </AlertDialogTitle>
            <AlertDialogDescription>
              确定移除「{removeSignupTarget?.nickname || removeSignupTarget?.username}
              」的
              {removeSignupTarget
                ? ACTIVITY_APPLY_ROLE_LABELS[removeSignupTarget.applyRole]
                : '报名'}
              记录吗？移除后对方可以重新提交。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full border-black/15">
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              className="rounded-full bg-black text-white"
              disabled={removeSignupMutation.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (removeSignupTarget)
                  removeSignupMutation.mutate(removeSignupTarget.id);
              }}
            >
              {removeSignupMutation.isPending ? '移除中…' : '确认移除'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={revokeTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRevokeTarget(null);
        }}
      >
        <AlertDialogContent className="rounded-lg shadow-none">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-xl font-normal">
              撤销积分发放
            </AlertDialogTitle>
            <AlertDialogDescription>
              确定撤销笔名「{revokeTarget?.penName}」的 +
              {revokeTarget?.points} 分吗？撤销后创作榜会实时重算。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full border-black/15">
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              className="rounded-full bg-black text-white"
              disabled={revokeMutation.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (revokeTarget) revokeMutation.mutate(revokeTarget.id);
              }}
            >
              {revokeMutation.isPending ? '撤销中…' : '确认撤销'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent className="rounded-lg shadow-none">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-xl font-normal">
              删除活动
            </AlertDialogTitle>
            <AlertDialogDescription>
              确定删除活动「{deleteTarget?.title}」吗？删除后不可恢复，同时会删除该活动已发放的积分记录。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full border-black/15">
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              className="rounded-full bg-black text-white"
              disabled={deleteMutation.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
              }}
            >
              {deleteMutation.isPending ? '删除中…' : '确认删除'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
