import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@client/src/components/ui/dialog';
import { useSiteSettings } from '@client/src/lib/site-settings';
import { ChristmasArt } from '@client/src/components/christmas/ChristmasArt';
import { X } from 'lucide-react';

interface ContactPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const ContactPanel = ({ open, onOpenChange }: ContactPanelProps) => {
  const { settings } = useSiteSettings();
  const paragraphs = settings.contactContent
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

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
        <div className="mt-2 max-h-[50vh] space-y-4 overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-[#4A3B38]">
          {paragraphs.length > 0 ? (
            paragraphs.map((block, index) => <p key={index}>{block}</p>)
          ) : (
            <p>编辑部暂未填写联系方式。</p>
          )}
        </div>
        <div className="mt-4 flex justify-end">
          <DialogClose asChild>
            <button
              type="button"
              aria-label="关闭联系面板"
              className="inline-flex items-center gap-2 rounded-full bg-[var(--primary)] px-5 py-2.5 text-sm text-[var(--primary-foreground)] transition-transform hover:scale-[1.03]"
            >
              <ChristmasArt art="gift" size={30} delay={120} />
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
