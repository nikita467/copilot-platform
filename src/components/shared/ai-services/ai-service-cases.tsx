"use client";

import { BookOpenIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useId, useState } from "react";

import { createAnomalyCaseAction } from "@/app/(app)/knowledge/actions";
import { initialEntryFormState } from "@/app/(app)/knowledge/form-state";
import { EntrySheet } from "@/components/shared/knowledge/entry-sheet";
import { buttonVariants } from "@/components/ui/button";
import messages from "@/messages/ru.json";
import { toAnomalyKey, type AnomalyCaseView } from "@/modules/knowledge/anomaly-case";
import { CASE_TYPE } from "@/modules/knowledge/types";
import { describeAnomalyRef } from "@/modules/metrics/describe-anomaly";

const t = messages.AnomalyExplanation.case;
const ONLY_CASE = [CASE_TYPE] as const;

/** Разбор каждой аномалии из ответа: ссылка на готовый или кнопка с заполненной формой. */
export function AiServiceCases({ cases }: { cases: AnomalyCaseView[] }) {
  if (cases.length === 0) return null;
  return (
    <div className="flex flex-col gap-3">
      <h3 className="font-medium">{t.heading}</h3>
      {cases.map((item) => (
        <AnomalyCase key={toAnomalyKey(item.anomaly)} item={item} />
      ))}
    </div>
  );
}

function AnomalyCase({ item }: { item: AnomalyCaseView }) {
  const { anomaly, title, problem } = item;
  const router = useRouter();
  const nameId = useId();
  // Next.js хранит прошлую страницу: вернувшись на неё, человек увидит ссылку, а не кнопку.
  const [entryId, setEntryId] = useState(item.entryId);
  const openEntry = useCallback(
    (id: string) => {
      setEntryId(id);
      router.push(`/knowledge/${id}`);
    },
    [router],
  );

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border bg-card p-3 text-card-foreground">
      <p id={nameId}>{describeAnomalyRef(anomaly)}</p>
      {entryId === null ? (
        <EntrySheet
          label={t.create}
          icon={BookOpenIcon}
          describedBy={nameId}
          title={t.sheetTitle}
          description={t.sheetDescription}
          action={createAnomalyCaseAction.bind(null, anomaly)}
          initialState={initialEntryFormState({ title, type: CASE_TYPE, problem })}
          types={ONLY_CASE}
          submitLabel={messages.Knowledge.form.createSubmit}
          onSaved={openEntry}
        />
      ) : (
        <Link
          href={`/knowledge/${entryId}`}
          aria-describedby={nameId}
          className={buttonVariants({ variant: "outline" })}
        >
          <BookOpenIcon aria-hidden data-icon="inline-start" />
          {messages.MetricAnomaly.openCase}
        </Link>
      )}
    </div>
  );
}
