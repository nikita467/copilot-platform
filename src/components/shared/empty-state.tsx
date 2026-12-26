import type { LucideIcon } from "lucide-react";

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  description: string;
};

/** Состояние «пусто»: иконка, заголовок и короткая подсказка, что здесь появится. */
export function EmptyState({ icon: Icon, title, description }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border px-6 py-16 text-center">
      {/* Иконка цвета foreground: приглушённый серый на сером кружке не дотягивает до 4.5:1. */}
      <span className="flex size-12 items-center justify-center rounded-full bg-muted text-foreground">
        <Icon aria-hidden className="size-6" />
      </span>
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="max-w-sm text-sm text-muted-foreground">{description}</p>
    </div>
  );
}
