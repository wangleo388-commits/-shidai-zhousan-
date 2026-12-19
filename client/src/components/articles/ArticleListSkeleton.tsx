import { Skeleton } from '@client/src/components/ui/skeleton';

export const ArticleListSkeleton = ({ rows = 5 }: { rows?: number }) => {
  return (
    <div>
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="border-b border-black/10 py-7">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-4 h-8 w-2/3" />
          <Skeleton className="mt-3 h-4 w-full max-w-xl" />
          <Skeleton className="mt-3 h-3 w-48" />
        </div>
      ))}
    </div>
  );
};

export const ArticleDetailSkeleton = () => {
  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <Skeleton className="h-3 w-20" />
      <Skeleton className="mt-6 h-4 w-24" />
      <Skeleton className="mt-5 h-12 w-4/5" />
      <Skeleton className="mt-5 h-4 w-52" />
      <div className="mt-12 space-y-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <Skeleton
            key={index}
            className={index % 4 === 3 ? 'h-4 w-2/3' : 'h-4 w-full'}
          />
        ))}
      </div>
    </div>
  );
};
