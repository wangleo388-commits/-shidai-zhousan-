import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronDown,
  ChevronUp,
  GripVertical,
  ImageIcon,
  Loader2,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { getDataloom } from '@lark-apaas/client-toolkit/dataloom';
import { logger } from '@lark-apaas/client-toolkit/logger';
import { getDefaultBucketId } from '@lark-apaas/client-toolkit/tools/storage';
import type { BackgroundImageItem } from '@shared/api.interface';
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
import { Image } from '@client/src/components/ui/image';
import { Skeleton } from '@client/src/components/ui/skeleton';
import { Switch } from '@client/src/components/ui/switch';
import { getApiErrorMessage } from '@client/src/lib/api-error';

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ACCEPTED_PATTERN = /\.(jpe?g|png|webp)$/i;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const BACKGROUNDS_QUERY_KEY = ['admin', 'background-images'];

interface UploadProgress {
  done: number;
  total: number;
  current: string;
}

const isAcceptedFile = (file: File): boolean =>
  ACCEPTED_TYPES.includes(file.type) || ACCEPTED_PATTERN.test(file.name);

const describeUploadError = (error: unknown): string => {
  if (typeof error === 'object' && error !== null) {
    const shape = error as { error_msg?: unknown; message?: unknown };
    if (typeof shape.error_msg === 'string' && shape.error_msg) {
      return shape.error_msg;
    }
    if (typeof shape.message === 'string' && shape.message) {
      return shape.message;
    }
  }
  return '上传失败，请稍后重试';
};

const removeStorageFiles = async (
  items: BackgroundImageItem[],
): Promise<void> => {
  const targets = items.filter((item) => item.filePath || item.url);
  if (targets.length === 0) return;
  try {
    const dataloom = await getDataloom();
    for (const item of targets) {
      try {
        await dataloom.storage
          .from(item.bucketId || getDefaultBucketId())
          .remove([item.filePath || item.url]);
      } catch (error: unknown) {
        logger.warn('清理背景图存储文件失败', error);
      }
    }
  } catch (error: unknown) {
    logger.warn('获取存储客户端失败，跳过背景图文件清理', error);
  }
};

const BackgroundImageRow = ({
  item,
  index,
  total,
  dragging,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop,
  onMove,
  onToggle,
  onDelete,
  toggling,
}: {
  item: BackgroundImageItem;
  index: number;
  total: number;
  dragging: boolean;
  onDragStart: (id: string) => void;
  onDragEnd: () => void;
  onDragOver: (event: React.DragEvent<HTMLLIElement>) => void;
  onDrop: (id: string) => void;
  onMove: (index: number, delta: number) => void;
  onToggle: (item: BackgroundImageItem, active: boolean) => void;
  onDelete: (item: BackgroundImageItem) => void;
  toggling: boolean;
}) => {
  return (
    <li
      draggable
      onDragStart={() => onDragStart(item.id)}
      onDragEnd={onDragEnd}
      onDragOver={onDragOver}
      onDrop={() => onDrop(item.id)}
      className={
        'flex flex-wrap items-center gap-4 border-b border-black/10 py-4 transition-colors sm:flex-nowrap ' +
        (dragging ? 'bg-black/[0.04] opacity-60' : 'hover:bg-black/[0.02]')
      }
    >
      <span
        className="flex size-8 shrink-0 cursor-grab items-center justify-center text-[#6F6F6F] active:cursor-grabbing"
        aria-hidden="true"
      >
        <GripVertical className="size-4" />
      </span>
      <div className="h-16 w-28 shrink-0 overflow-hidden rounded-md border border-black/10 bg-black/[0.04] sm:h-[72px] sm:w-32">
        <Image
          src={item.url}
          alt={`背景图 ${item.fileName}`}
          sizes="128px"
          className="h-full w-full object-cover"
        />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-black">
          {item.fileName || '未命名图片'}
        </p>
        <p className="mt-1 text-xs text-[#6F6F6F]">
          <span className="tnum">
            #{String(index + 1).padStart(2, '0')}
          </span>
          {' · '}
          {item.isActive ? '首页轮播中' : '已停用'}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <div className="flex items-center gap-2">
          <Switch
            checked={item.isActive}
            onCheckedChange={(checked) => onToggle(item, checked)}
            disabled={toggling}
            aria-label={`${item.isActive ? '停用' : '启用'}背景图 ${item.fileName}`}
          />
          <span className="hidden text-xs text-[#6F6F6F] sm:inline">
            {item.isActive ? '启用' : '停用'}
          </span>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 rounded-full text-[#6F6F6F] hover:text-black"
          onClick={() => onMove(index, -1)}
          disabled={index === 0}
          aria-label={`上移背景图 ${item.fileName}`}
        >
          <ChevronUp className="size-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 rounded-full text-[#6F6F6F] hover:text-black"
          onClick={() => onMove(index, 1)}
          disabled={index === total - 1}
          aria-label={`下移背景图 ${item.fileName}`}
        >
          <ChevronDown className="size-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 rounded-full text-[#6F6F6F] hover:text-black"
          onClick={() => onDelete(item)}
          aria-label={`删除背景图 ${item.fileName}`}
        >
          <Trash2 className="size-4" />
        </Button>
      </div>
    </li>
  );
};

export const BackgroundImagesPanel = () => {
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [ordered, setOrdered] = useState<BackgroundImageItem[]>([]);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [uploading, setUploading] = useState<boolean>(false);
  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<BackgroundImageItem | null>(
    null,
  );
  const [resetOpen, setResetOpen] = useState<boolean>(false);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: BACKGROUNDS_QUERY_KEY,
    queryFn: () => adminApi.listBackgroundImages(),
  });

  useEffect(() => {
    setOrdered(data?.items ?? []);
  }, [data]);

  const invalidate = (): void => {
    queryClient.invalidateQueries({ queryKey: BACKGROUNDS_QUERY_KEY });
    queryClient.invalidateQueries({ queryKey: ['site-settings-public'] });
  };

  const toggleMutation = useMutation({
    mutationFn: ({
      id,
      isActive,
    }: {
      id: string;
      isActive: boolean;
    }) => adminApi.updateBackgroundImage(id, { isActive }),
    retry: false,
    onSuccess: () => {
      invalidate();
    },
    onError: (mutationError: unknown) => {
      toast.error(
        getApiErrorMessage(mutationError, '更新背景图状态失败，请稍后重试'),
      );
    },
  });

  const reorderMutation = useMutation({
    mutationFn: (items: BackgroundImageItem[]) =>
      adminApi.reorderBackgroundImages({
        items: items.map((item, index) => ({ id: item.id, sortOrder: index })),
      }),
    retry: false,
    onSuccess: () => {
      invalidate();
    },
    onError: (mutationError: unknown) => {
      toast.error(
        getApiErrorMessage(mutationError, '保存背景图顺序失败，请稍后重试'),
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (item: BackgroundImageItem) =>
      adminApi.deleteBackgroundImage(item.id),
    retry: false,
    onSuccess: async (removed: BackgroundImageItem) => {
      await removeStorageFiles([removed]);
      toast.success('背景图已删除');
      invalidate();
    },
    onError: (mutationError: unknown) => {
      toast.error(
        getApiErrorMessage(mutationError, '删除背景图失败，请稍后重试'),
      );
    },
  });

  const resetMutation = useMutation({
    mutationFn: () => adminApi.resetBackgroundImages(),
    retry: false,
    onSuccess: async (response) => {
      await removeStorageFiles(response.removed);
      toast.success('已恢复默认背景');
      invalidate();
    },
    onError: (mutationError: unknown) => {
      toast.error(
        getApiErrorMessage(mutationError, '恢复默认背景失败，请稍后重试'),
      );
    },
  });

  const submitOrder = (next: BackgroundImageItem[]): void => {
    const previous = ordered;
    setOrdered(next);
    reorderMutation.mutate(next, {
      onError: () => {
        setOrdered(previous);
      },
    });
  };

  const moveItem = (index: number, delta: number): void => {
    const target = index + delta;
    if (target < 0 || target >= ordered.length) return;
    const next = [...ordered];
    const [moved] = next.splice(index, 1);
    if (!moved) return;
    next.splice(target, 0, moved);
    submitOrder(next);
  };

  const handleDrop = (targetId: string): void => {
    if (!draggingId || draggingId === targetId) {
      setDraggingId(null);
      return;
    }
    const from = ordered.findIndex((item) => item.id === draggingId);
    const to = ordered.findIndex((item) => item.id === targetId);
    setDraggingId(null);
    if (from < 0 || to < 0) return;
    const next = [...ordered];
    const [moved] = next.splice(from, 1);
    if (!moved) return;
    next.splice(to, 0, moved);
    submitOrder(next);
  };

  const handleFiles = async (fileList: FileList | null): Promise<void> => {
    const files = Array.from(fileList ?? []);
    if (files.length === 0) return;
    const errors: string[] = [];
    const validFiles: File[] = [];
    for (const file of files) {
      if (!isAcceptedFile(file)) {
        errors.push(`${file.name}：仅支持 JPG / PNG / WebP 格式`);
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        errors.push(`${file.name}：文件超过 5MB 上限`);
        continue;
      }
      validFiles.push(file);
    }
    setUploadErrors(errors);
    if (validFiles.length === 0) return;

    setUploading(true);
    setProgress({ done: 0, total: validFiles.length, current: validFiles[0].name });
    let uploadedCount = 0;
    try {
      const dataloom = await getDataloom();
      const bucket = dataloom.storage.from(getDefaultBucketId());
      for (let index = 0; index < validFiles.length; index += 1) {
        const file = validFiles[index];
        if (!file) continue;
        setProgress({
          done: index,
          total: validFiles.length,
          current: file.name,
        });
        const { data: uploaded, error: uploadError } =
          await bucket.uploadFile(file);
        if (uploadError || !uploaded) {
          errors.push(
            `${file.name}：${describeUploadError(uploadError)}`,
          );
          break;
        }
        try {
          await adminApi.createBackgroundImage({
            fileName: file.name,
            url: uploaded.download_url,
            filePath: uploaded.file_path,
            bucketId: uploaded.bucket_id,
            mimeType: file.type,
            sizeBytes: file.size,
          });
        } catch (createError: unknown) {
          errors.push(
            `${file.name}：${getApiErrorMessage(createError, '保存图片记录失败')}`,
          );
          break;
        }
        uploadedCount += 1;
        setProgress({
          done: index + 1,
          total: validFiles.length,
          current: file.name,
        });
        if (index < validFiles.length - 1) {
          await new Promise((resolve) => window.setTimeout(resolve, 200));
        }
      }
    } catch (uploadError: unknown) {
      errors.push(describeUploadError(uploadError));
    } finally {
      setUploadErrors(errors);
      setUploading(false);
      setProgress(null);
      if (inputRef.current) inputRef.current.value = '';
      if (uploadedCount > 0) {
        invalidate();
        toast.success(`已上传 ${uploadedCount} 张背景图`);
      }
    }
  };

  const handleToggle = (
    item: BackgroundImageItem,
    isActive: boolean,
  ): void => {
    setOrdered((current) =>
      current.map((row) =>
        row.id === item.id ? { ...row, isActive } : row,
      ),
    );
    toggleMutation.mutate(
      { id: item.id, isActive },
      {
        onError: () => {
          setOrdered((current) =>
            current.map((row) =>
              row.id === item.id ? { ...row, isActive: item.isActive } : row,
            ),
          );
        },
      },
    );
  };

  const uploadPercent = progress
    ? Math.round((progress.done / Math.max(progress.total, 1)) * 100)
    : 0;

  return (
    <section aria-labelledby="settings-backgrounds-heading">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Hero Backgrounds</p>
          <h2
            id="settings-backgrounds-heading"
            className="font-display mt-2 text-2xl tracking-tight text-black"
          >
            首屏背景图
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#6F6F6F]">
            上传后将自动用于首页首屏轮播，并沿用推拉、交叉淡入淡出与双主题滤镜。没有上传或全部停用时，首页使用默认的三张校园图。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="rounded-full bg-black px-5 text-sm text-white"
          >
            {uploading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Upload className="size-4" />
            )}
            {uploading ? '上传中…' : '上传图片'}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="rounded-full border-black/15 text-black"
            disabled={uploading || ordered.length === 0 || resetMutation.isPending}
            onClick={() => setResetOpen(true)}
          >
            <RotateCcw className="size-4" />
            恢复默认背景
          </Button>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="sr-only"
            aria-label="选择背景图文件"
            onChange={(event) => {
              void handleFiles(event.target.files);
            }}
          />
        </div>
      </div>

      <p className="mt-3 text-xs text-[#6F6F6F]">
        仅支持 JPG / PNG / WebP，单张不超过 5MB，可一次选择多张；上传后可拖拽或使用上下按钮调整顺序。
      </p>

      {progress ? (
        <div
          className="mt-4 rounded-lg border border-black/10 bg-black/[0.02] p-4"
          aria-live="polite"
        >
          <div className="flex items-center justify-between gap-4 text-xs text-[#6F6F6F]">
            <span className="truncate">
              正在上传 {Math.min(progress.done + 1, progress.total)} /{' '}
              {progress.total}：{progress.current}
            </span>
            <span className="tnum shrink-0">{uploadPercent}%</span>
          </div>
          <div className="mt-2 h-1 overflow-hidden rounded-full bg-black/10">
            <div
              className="h-full bg-black transition-[width] duration-300"
              style={{ width: `${uploadPercent}%` }}
            />
          </div>
        </div>
      ) : null}

      {uploadErrors.length > 0 ? (
        <div
          className="mt-4 border-l-2 border-black pl-4 text-sm text-black"
          role="alert"
        >
          <p className="font-medium">有图片未能上传：</p>
          <ul className="mt-2 space-y-1 text-xs leading-relaxed text-[#6F6F6F]">
            {uploadErrors.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-6">
        {isLoading ? (
          <div className="space-y-3">
            {[0, 1].map((item) => (
              <div
                key={item}
                className="flex items-center gap-4 border-b border-black/10 py-4"
              >
                <Skeleton className="size-8 rounded-full" />
                <Skeleton className="h-16 w-28 rounded-md" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="border-l-2 border-black py-4 pl-4">
            <p className="text-sm text-black">
              {getApiErrorMessage(error, '背景图列表加载失败，请稍后重试')}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-3 rounded-full border-black/15"
              onClick={() => refetch()}
            >
              重试
            </Button>
          </div>
        ) : ordered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-black/15 px-6 py-10 text-center">
            <ImageIcon className="size-6 text-[#6F6F6F]" aria-hidden="true" />
            <p className="mt-3 text-sm text-black">
              还没有上传背景图，当前使用默认的三张校园图。
            </p>
            <p className="mt-1 text-xs text-[#6F6F6F]">
              选择本机图片上传后，会自动出现在首页首屏轮播中。
            </p>
          </div>
        ) : (
          <ul className="border-t border-black/10">
            {ordered.map((item, index) => (
              <BackgroundImageRow
                key={item.id}
                item={item}
                index={index}
                total={ordered.length}
                dragging={draggingId === item.id}
                onDragStart={setDraggingId}
                onDragEnd={() => setDraggingId(null)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={handleDrop}
                onMove={moveItem}
                onToggle={handleToggle}
                onDelete={setDeleteTarget}
                toggling={toggleMutation.isPending}
              />
            ))}
          </ul>
        )}
      </div>

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent className="rounded-lg border-black/10">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-2xl font-normal">
              删除这张背景图？
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm leading-relaxed text-[#6F6F6F]">
              将从首页轮播中移除「{deleteTarget?.fileName}」，并删除已上传的图片文件。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full border-black/15">
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              className="rounded-full bg-black text-white"
              onClick={() => {
                if (deleteTarget) deleteMutation.mutate(deleteTarget);
                setDeleteTarget(null);
              }}
            >
              删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={resetOpen} onOpenChange={setResetOpen}>
        <AlertDialogContent className="rounded-lg border-black/10">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-2xl font-normal">
              恢复默认背景？
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm leading-relaxed text-[#6F6F6F]">
              将移除所有已上传的背景图，首页首屏恢复为默认的三张校园图。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-full border-black/15">
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              className="rounded-full bg-black text-white"
              onClick={() => {
                resetMutation.mutate();
                setResetOpen(false);
              }}
            >
              恢复默认
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
};
