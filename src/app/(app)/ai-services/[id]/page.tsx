import { ArrowLeftIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { AiServiceDetails } from "@/components/shared/ai-services/ai-service-details";
import { AiServiceHistory } from "@/components/shared/ai-services/ai-service-history";
import { AiServiceRunner } from "@/components/shared/ai-services/ai-service-runner";
import { RoleNotice } from "@/components/shared/auth/role-notice";
import { buttonVariants } from "@/components/ui/button";
import { fillTemplate } from "@/lib/fill-template";
import { currentUserCan } from "@/lib/current-member";
import messages from "@/messages/ru.json";

import { loadAiServiceCard } from "../controller";

type AiServicePageProps = PageProps<"/ai-services/[id]">;

/** Заголовок вкладки — название сервиса. */
export async function generateMetadata({ params }: AiServicePageProps): Promise<Metadata> {
  const { name } = await loadAiServiceCard((await params).id);
  return { title: name };
}

/** Страница сервиса: описание, запуск с результатом и история из журнала. */
export default async function AiServicePage({ params }: AiServicePageProps) {
  const service = await loadAiServiceCard((await params).id);
  const canRun = await currentUserCan("aiServices.run");
  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/ai-services"
        className={buttonVariants({ variant: "ghost", className: "self-start" })}
      >
        <ArrowLeftIcon aria-hidden data-icon="inline-start" />
        {messages.AiServices.backToList}
      </Link>
      <AiServiceDetails service={service} />
      {/* key: на странице другого сервиса прежний результат не нужен. */}
      {canRun ? (
        <AiServiceRunner
          key={service.id}
          serviceId={service.id}
          name={service.name}
          disabledReason={service.disabledReason}
        />
      ) : (
        <ReadOnlyRun disabledReason={service.disabledReason} />
      )}
      <AiServiceHistory runs={service.history} />
    </div>
  );
}

/** Вместо «Запустить». Выключенный сервис не запустит никто, поэтому там причина, а не роль. */
function ReadOnlyRun({ disabledReason }: { disabledReason: string | null }) {
  const t = messages.AiServices;
  if (disabledReason === null) return <RoleNotice text={t.readOnly} />;
  return <p className="text-sm">{fillTemplate(t.disabledReason, { reason: disabledReason })}</p>;
}
