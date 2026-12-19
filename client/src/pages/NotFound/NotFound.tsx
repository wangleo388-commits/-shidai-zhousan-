import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@client/src/components/ui/button';

const NotFound = () => {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-3xl flex-col justify-center px-6 py-16">
      <p className="eyebrow tnum">404 · Page not found</p>
      <h1 className="font-display mt-4 text-4xl font-normal tracking-tight sm:text-5xl">
        这一页没有找到
      </h1>
      <p className="font-display mt-3 text-lg italic text-[#6F6F6F]">
        This page could not be found.
      </p>
      <p className="mt-4 max-w-md text-sm leading-relaxed text-[#6F6F6F]">
        它可能被移走了，或者链接写错了。不如回到首页，看看这一期写了什么。
      </p>
      <div className="mt-8">
        <Button
          asChild
          className="rounded-full bg-black px-6 py-2.5 text-sm text-white"
        >
          <Link to="/">
            <ArrowLeft className="size-4" />
            回到首页
            <span className="en-label ml-2 hidden sm:inline">Back home</span>
          </Link>
        </Button>
      </div>
    </div>
  );
};

export default NotFound;
