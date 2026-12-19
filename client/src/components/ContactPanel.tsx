import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@client/src/components/ui/dialog';
import { X } from 'lucide-react';

interface ContactPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const ContactPanel = ({ open, onOpenChange }: ContactPanelProps) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-lg border-black/10 bg-white p-8 shadow-none">
        <DialogHeader className="space-y-3 text-left">
          <p className="eyebrow">Contact</p>
          <DialogTitle className="font-display text-3xl font-normal tracking-tight text-black">
            联系编辑部
            <span className="en-label ml-2">Contact the editors</span>
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed text-[#6F6F6F]">
            这里是「时代周三」的联系入口。
          </DialogDescription>
        </DialogHeader>
        <div className="mt-2 space-y-4 text-sm leading-relaxed text-[#6F6F6F]">
          <p>
            本面板为示例性质：初版暂未接入真实的咨询提交或留言表单，在这里填写的内容不会被发送或保存。
          </p>
          <p>
            如需联系编辑部，请留意首页管理员发布的公告；你也可以先注册账号，在站内给文章点赞、评论。
          </p>
        </div>
        <div className="mt-4 flex justify-end">
          <DialogClose asChild>
            <button
              type="button"
              aria-label="关闭联系面板"
              className="inline-flex items-center gap-2 rounded-full bg-black px-5 py-2.5 text-sm text-white transition-transform hover:scale-[1.03]"
            >
              关闭
              <span className="en-label ml-1.5">Close</span>
              <X className="size-4" />
            </button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
};
