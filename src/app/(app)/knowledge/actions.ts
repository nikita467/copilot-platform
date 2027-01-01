"use server";

import { revalidatePath } from "next/cache";

import { getCurrentActor } from "@/lib/current-member";
import { logActionError } from "@/lib/log-action-error";
import messages from "@/messages/ru.json";
import { parseAnomalyRef } from "@/modules/knowledge/anomaly-case";
import { createAnomalyCase } from "@/modules/knowledge/anomaly-case-service";
import { parseEntryForm } from "@/modules/knowledge/entry-form-schema";
import { parseLinkForm } from "@/modules/knowledge/link-form-schema";
import {
  reviewKnowledgeEntry,
  unreviewKnowledgeEntry,
  type ReviewEntryResult,
  type UnreviewEntryResult,
} from "@/modules/knowledge/review-service";
import {
  addKnowledgeLink,
  createKnowledgeEntry,
  removeKnowledgeLink,
  updateKnowledgeEntry,
  type AddLinkResult,
} from "@/modules/knowledge/service";
import { CASE_TYPE } from "@/modules/knowledge/types";
import type { AnomalyRef } from "@/modules/metrics/types";

import {
  INITIAL_LINK_FORM_STATE,
  initialEntryFormState,
  readEntryForm,
  type EntryFormState,
  type LinkFormState,
  type RemoveLinkState,
  type ReviewState,
} from "./form-state";
import { parseEntryVersion, parseKnowledgeId } from "./query";

// Контроллер форм базы знаний: проверяет вход схемой Zod и зовёт сервис. В базу не ходит.
// id приходят из браузера (через .bind), поэтому их тоже проверяем, как любой вход.

const form = messages.Knowledge.form;
const linkErrors = messages.Knowledge.links.errors;

/** Список и страницы всех записей: название и связи видны и на страницах соседей. */
const refreshPages = () => revalidatePath("/knowledge", "layout");

export async function createEntryAction(
  _previous: EntryFormState,
  formData: FormData,
): Promise<EntryFormState> {
  const state = initialEntryFormState(readEntryForm(formData));
  const parsed = parseEntryForm(state.values);
  if (!parsed.success) return { ...state, fieldErrors: parsed.fieldErrors };

  try {
    const result = await createKnowledgeEntry(parsed.data, await getCurrentActor());
    if (result.status === "forbidden") return { ...state, formError: messages.Auth.forbidden };
    refreshPages();
    return { ...state, savedId: result.id };
  } catch (error) {
    logActionError(error);
    return { ...state, formError: form.saveError };
  }
}

/** Отказ сервиса → ошибка всей формы. */
const ANOMALY_CASE_ERRORS = {
  exists: messages.AnomalyExplanation.case.errors.exists,
  not_anomaly: messages.AnomalyExplanation.case.errors.notAnomaly,
  forbidden: messages.Auth.forbidden,
};

/** «Сделать разбор» под ответом «Объяснения аномалии». */
export async function createAnomalyCaseAction(
  rawAnomaly: AnomalyRef,
  _previous: EntryFormState,
  formData: FormData,
): Promise<EntryFormState> {
  const state = initialEntryFormState(readEntryForm(formData));
  const anomaly = parseAnomalyRef(rawAnomaly);
  if (anomaly === null) return { ...state, formError: ANOMALY_CASE_ERRORS.not_anomaly };
  const parsed = parseEntryForm(state.values);
  if (!parsed.success) return { ...state, fieldErrors: parsed.fieldErrors };
  if (parsed.data.type !== CASE_TYPE) return { ...state, fieldErrors: { type: form.errors.type } };

  try {
    const result = await createAnomalyCase(anomaly, parsed.data, await getCurrentActor());
    if (result.status !== "created") {
      return { ...state, formError: ANOMALY_CASE_ERRORS[result.status] };
    }
    refreshPages();
    // В баннере появится ссылка на разбор.
    revalidatePath("/dashboard");
    return { ...state, savedId: result.id };
  } catch (error) {
    logActionError(error);
    return { ...state, formError: form.saveError };
  }
}

export async function updateEntryAction(
  rawId: string,
  _previous: EntryFormState,
  formData: FormData,
): Promise<EntryFormState> {
  const state = initialEntryFormState(readEntryForm(formData));
  const id = parseKnowledgeId(rawId);
  if (id === null) return { ...state, formError: form.notFound };
  const parsed = parseEntryForm(state.values);
  if (!parsed.success) return { ...state, fieldErrors: parsed.fieldErrors };

  try {
    const result = await updateKnowledgeEntry(id, parsed.data, await getCurrentActor());
    if (result === "forbidden") return { ...state, formError: messages.Auth.forbidden };
    if (result === "not_found") return { ...state, formError: form.notFound };
    if (result === "type_locked") {
      const reason = parsed.data.type === CASE_TYPE ? "text" : "case";
      return { ...state, fieldErrors: { type: form.typeLocked[reason] } };
    }
    if (result === "no_changes") return { ...state, formError: form.noChanges };
    refreshPages();
    return { ...state, savedId: id };
  } catch (error) {
    logActionError(error);
    return { ...state, formError: form.saveError };
  }
}

const review = messages.Knowledge.review;
const REVIEW_MESSAGES: Record<ReviewEntryResult | UnreviewEntryResult, string> = {
  reviewed: review.done,
  unreviewed: review.undone,
  already_reviewed: review.errors.alreadyReviewed,
  not_reviewed: review.errors.notReviewed,
  changed: review.errors.changed,
  incomplete: review.errors.incomplete,
  not_found: form.notFound,
  forbidden: messages.Auth.forbidden,
};

/** Отвечает кнопке отметки. При отказе страницу тоже обновляем: на ней устаревшие данные. */
async function runReview(
  change: () => Promise<ReviewEntryResult | UnreviewEntryResult>,
): Promise<ReviewState> {
  try {
    const result = await change();
    if (result !== "forbidden") refreshPages();
    const isError = result !== "reviewed" && result !== "unreviewed";
    return { message: REVIEW_MESSAGES[result], isError };
  } catch (error) {
    logActionError(error);
    return { message: review.errors.save, isError: true };
  }
}

export async function reviewEntryAction(rawId: string, rawVersion: string): Promise<ReviewState> {
  const id = parseKnowledgeId(rawId);
  const version = parseEntryVersion(rawVersion);
  if (id === null || version === null) return { message: form.notFound, isError: true };
  return runReview(async () => reviewKnowledgeEntry(id, version, await getCurrentActor()));
}

export async function unreviewEntryAction(rawId: string): Promise<ReviewState> {
  const id = parseKnowledgeId(rawId);
  if (id === null) return { message: form.notFound, isError: true };
  return runReview(async () => unreviewKnowledgeEntry(id, await getCurrentActor()));
}

/** Отказ сервиса → ошибка у поля или у всей формы. */
const ADD_LINK_STATES: Record<AddLinkResult, Partial<LinkFormState>> = {
  added: { added: true },
  not_found: { formError: linkErrors.notFound },
  self: { fieldErrors: { target: linkErrors.self } },
  duplicate: { fieldErrors: { target: linkErrors.duplicate } },
  target_not_found: { fieldErrors: { target: linkErrors.targetNotFound } },
  forbidden: { formError: messages.Auth.forbidden },
};

export async function addLinkAction(
  rawEntryId: string,
  _previous: LinkFormState,
  formData: FormData,
): Promise<LinkFormState> {
  const entryId = parseKnowledgeId(rawEntryId);
  if (entryId === null) return { ...INITIAL_LINK_FORM_STATE, formError: linkErrors.notFound };
  const parsed = parseLinkForm({ type: formData.get("type"), target: formData.get("target") });
  if (!parsed.success) return { ...INITIAL_LINK_FORM_STATE, fieldErrors: parsed.fieldErrors };

  try {
    const result = await addKnowledgeLink(entryId, parsed.data, await getCurrentActor());
    if (result === "added") refreshPages();
    return { ...INITIAL_LINK_FORM_STATE, ...ADD_LINK_STATES[result] };
  } catch (error) {
    logActionError(error);
    return { ...INITIAL_LINK_FORM_STATE, formError: linkErrors.save };
  }
}

export async function removeLinkAction(
  rawEntryId: string,
  rawLinkId: string,
): Promise<RemoveLinkState> {
  const entryId = parseKnowledgeId(rawEntryId);
  const linkId = parseKnowledgeId(rawLinkId);
  if (entryId === null || linkId === null) return { error: linkErrors.notFound };

  try {
    const result = await removeKnowledgeLink(entryId, linkId, await getCurrentActor());
    if (result === "forbidden") return { error: messages.Auth.forbidden };
    // И при отказе: если связь убрали в другой вкладке, она исчезнет и здесь.
    refreshPages();
    return { error: result === "removed" ? null : linkErrors.notFound };
  } catch (error) {
    logActionError(error);
    return { error: linkErrors.save };
  }
}
