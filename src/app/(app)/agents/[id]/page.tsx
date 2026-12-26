import { ArrowLeftIcon, FileTextIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { AgentDetails } from "@/components/shared/agents/agent-details";
import { AgentHistory } from "@/components/shared/agents/agent-history";
import { AgentHistoryFilterSwitcher } from "@/components/shared/agents/agent-history-filter";
import { AgentStatusButton } from "@/components/shared/agents/agent-status-button";
import { MetricsCheckButton } from "@/components/shared/agents/metrics-check-button";
import { WorkloadCheckButton } from "@/components/shared/agents/workload-check-button";
import { RoleNotice } from "@/components/shared/auth/role-notice";
import { REPORT_PATH } from "@/components/shared/reports/report-path";
import { buttonVariants } from "@/components/ui/button";
import { currentUserCan } from "@/lib/current-member";
import messages from "@/messages/ru.json";

import { loadAgentCard } from "../controller";
import { buildAgentHref, parseHistoryFilter } from "../query";

type AgentPageProps = PageProps<"/agents/[id]">;

async function loadPage({ params, searchParams }: AgentPageProps) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const filter = parseHistoryFilter(query);
  return { agent: await loadAgentCard(id, filter), filter };
}

/** Заголовок вкладки — имя агента. */
export async function generateMetadata(props: AgentPageProps): Promise<Metadata> {
  const { agent } = await loadPage(props);
  return { title: agent.name };
}

/** Страница агента: роль, права, пауза и история из журнала. */
export default async function AgentPage(props: AgentPageProps) {
  const { agent, filter } = await loadPage(props);
  const canManage = await currentUserCan("agents.manage");
  const hrefs = {
    all: buildAgentHref(agent.id, "all"),
    actions: buildAgentHref(agent.id, "actions"),
    status: buildAgentHref(agent.id, "status"),
  };

  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/agents"
        className={buttonVariants({ variant: "ghost", className: "self-start" })}
      >
        <ArrowLeftIcon aria-hidden data-icon="inline-start" />
        {messages.Agents.backToList}
      </Link>
      <AgentDetails
        agent={agent}
        actions={
          canManage ? (
            <div className="flex flex-col gap-3">
              {agent.key === "metrics_analyst" && <MetricsCheckButton />}
              {agent.key === "load_planner" && <WorkloadCheckButton />}
              <AgentStatusButton agentId={agent.id} agentName={agent.name} status={agent.status} />
            </div>
          ) : (
            <RoleNotice text={messages.Agents.readOnly} />
          )
        }
        link={
          agent.key === "report_writer" && (
            <Link
              href={REPORT_PATH}
              className={buttonVariants({ variant: "outline", className: "self-start" })}
            >
              <FileTextIcon aria-hidden data-icon="inline-start" />
              {messages.Report.open}
            </Link>
          )
        }
      />
      <AgentHistory
        items={agent.history}
        filter={filter}
        filterSwitcher={<AgentHistoryFilterSwitcher current={filter} hrefs={hrefs} />}
      />
    </div>
  );
}
