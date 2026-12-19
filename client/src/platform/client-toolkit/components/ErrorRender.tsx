interface ErrorRenderProps {
  error: Error;
  resetErrorBoundary?: () => void;
}

/** 替代平台错误页：给出可读的错误信息与重试入口 */
export const ErrorRender = ({ error, resetErrorBoundary }: ErrorRenderProps) => (
  <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
    <p className="text-xs uppercase tracking-[0.18em] text-[#6F6F6F]">
      Something went wrong
    </p>
    <h1 className="font-display text-3xl font-normal text-black">页面出了点问题</h1>
    <p className="max-w-md text-sm leading-relaxed text-[#6F6F6F]">
      {error?.message || '未知错误，请刷新页面重试。'}
    </p>
    {resetErrorBoundary ? (
      <button
        type="button"
        onClick={resetErrorBoundary}
        className="rounded-full bg-black px-6 py-2.5 text-sm text-white transition-transform hover:scale-[1.03]"
      >
        重试
      </button>
    ) : null}
  </div>
);

export default ErrorRender;
