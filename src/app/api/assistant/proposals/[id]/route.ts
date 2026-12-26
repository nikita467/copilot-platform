import { toProposalView } from "@/app/(app)/assistant/proposal-view";
import { findCurrentUser } from "@/lib/current-member";
import { loginRequired } from "@/lib/login-required";
import messages from "@/messages/ru.json";
import { parseProposalId } from "@/modules/proposals/request-schema";
import { getProposal } from "@/modules/proposals/service";

// Контроллер одной карточки: сюда приходит ссылка из уведомления. В базу не ходит.

type Context = { params: Promise<{ id: string }> };

/** GET /api/assistant/proposals/[id] → ProposalView */
export async function GET(_request: Request, { params }: Context) {
  const id = parseProposalId((await params).id);
  try {
    const user = await findCurrentUser();
    if (user === null) return loginRequired();
    const proposal = id === null ? null : await getProposal(id);
    if (proposal === null) {
      return Response.json({ error: messages.Assistant.proposal.notFound }, { status: 404 });
    }
    return Response.json(toProposalView(proposal, user.role));
  } catch (error) {
    // Подробности — только в лог сервера: в ответе не должно быть устройства базы.
    console.error(error);
    return Response.json({ error: messages.Assistant.errorTitle }, { status: 500 });
  }
}
