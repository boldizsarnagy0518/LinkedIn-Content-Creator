import {
  normalizeContentItemDetail,
  normalizeContentItemList,
  normalizeContentOpsError,
  normalizeWritingProfile
} from "@/lib/contentops-contract";
import type {
  AuthorMemory,
  ContentItemDetail,
  ContentItemListResponse,
  ContentWorkflowStatus,
  WritingProfile
} from "@/types/content";

const API_ROOT = "/api/workflow";

function authorMemory(value: unknown): AuthorMemory {
  const memory = value as AuthorMemory | null;
  if (!memory || typeof memory.background !== "string" || typeof memory.revision !== "string" ||
      !Array.isArray(memory.past_posts) || !memory.past_posts.every((post) =>
        post && typeof post.title === "string" && typeof post.body === "string" &&
        typeof post.topics === "string" && typeof post.use_as_example === "boolean")) {
    throw new Error("A profiladatok nem olvashatók. Próbáld újra.");
  }
  return memory;
}

export async function getAuthorMemory(): Promise<AuthorMemory> {
  return authorMemory(await request("/writing-profile/memory"));
}

export async function saveAuthorMemory(memory: AuthorMemory): Promise<AuthorMemory> {
  return authorMemory(await request("/writing-profile/memory", { ...mutation({ memory }), method: "PUT" }));
}
export async function getBackupStatus() {
  return await request("/writing-profile/backup") as { state: string; date?: string; keep?: number };
}

const retryKeys = new Map<string, string>();

export class ContentOpsApiError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly requestId: string
  ) {
    super(message);
    this.name = "ContentOpsApiError";
  }
}

// Preserve the API's error codes and retry semantics. A server may also send
// already-localised explanations for validation and source/profile conflicts.
function workflowMessage(message: string, code: string) {
  if (message.startsWith("Invalid source URL") || message.startsWith("Use a public link") ||
      message.startsWith("A researched brief")) return "Adj meg érvényes, nyilvános forráslinket és rövid jegyzetet.";
  if (message.includes("planned_for")) return "Válassz jövőbeli időpontot.";
  if (message.startsWith("Provide at least one metric")) return "Adj meg egy mérőszámot vagy megfigyelést.";
  if (message.includes("must not be empty")) return "Töltsd ki a kötelező mezőket.";
  if (code === "content_item_not_found") return "A bejegyzés nem található. Frissítsd a listát.";
  if (code === "content_workflow_conflict" && /^(A newer |Archived |Feedback |Save a |Only |The |Content |A published |This |Performance |No outstanding |Idempotency )/.test(message)) {
    return "A bejegyzés állapota közben megváltozott. Frissíts, majd nézd át a legutóbbi mentést.";
  }
  return message;
}

export function clearPendingWrites(id: string) {
  const prefix = `/content-items/${encodeURIComponent(id)}/`;
  for (const key of retryKeys.keys()) if (key.startsWith(prefix)) retryKeys.delete(key);
}

export async function ownerRequest<T>(path: string, body?: unknown, code?: string, method = "POST"): Promise<T> {
  const data = await request(path, body === undefined ? undefined : {
    method, body: JSON.stringify(body), headers: code ? { "X-Owner-Code": code } : {}
  }, false);
  return data as T;
}

// The local owner code lives only in this tab's memory: never storage, a cookie or a URL.
// It is reused for later owner actions until the page reloads. The API issues a new code
// on every restart, so a rejected code is forgotten and the form asks again.
let rememberedOwnerCode = "";
const ownerCodeListeners = new Set<() => void>();

function setOwnerCode(code: string) {
  if (code === rememberedOwnerCode) return;
  rememberedOwnerCode = code;
  ownerCodeListeners.forEach((listener) => listener());
}

export function subscribeOwnerCode(listener: () => void) {
  ownerCodeListeners.add(listener);
  return () => { ownerCodeListeners.delete(listener); };
}

export function ownerCodeRemembered() {
  return Boolean(rememberedOwnerCode);
}

export function forgetOwnerCode() {
  setOwnerCode("");
}

async function withOwnerCode<T>(supplied: string | undefined, send: (code: string) => Promise<T>): Promise<T> {
  const code = supplied?.trim() || rememberedOwnerCode;
  try {
    const result = await send(code);
    if (code) setOwnerCode(code);
    return result;
  } catch (error) {
    if (error instanceof ContentOpsApiError && error.code === "owner_code") forgetOwnerCode();
    throw error;
  }
}

export async function ownerAction<T>(path: string, body: unknown, code?: string): Promise<T> {
  return withOwnerCode(code, (owner) => ownerRequest<T>(path, body, owner));
}

async function request(path: string, init?: RequestInit, retryable = true): Promise<unknown> {
  let retryIdentity: string | null = null;
  if (retryable && init?.body && typeof init.body === "string" && init.method !== "GET") {
    const body = JSON.parse(init.body) as Record<string, unknown>;
    const suppliedKey = typeof body.idempotency_key === "string" ? body.idempotency_key : crypto.randomUUID();
    delete body.idempotency_key;
    retryIdentity = `${path}:${JSON.stringify(body)}`;
    const key = retryKeys.get(retryIdentity) ?? suppliedKey;
    retryKeys.set(retryIdentity, key);
    init = { ...init, body: JSON.stringify({ ...body, idempotency_key: key }) };
  }
  const response = await fetch(`${API_ROOT}${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...init?.headers
    }
  }).catch(() => {
    // The server might already have accepted the write. Keep its idempotency key.
    throw new ContentOpsApiError(
      retryIdentity
        ? "Megszakadt a kapcsolat. Ellenőrizd a mentést, majd szükség esetén próbáld újra."
        : "Nem sikerült betölteni az adatokat. Ellenőrizd a kapcsolatot.",
      "network_error", crypto.randomUUID()
    );
  });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    if (retryIdentity && response.status < 500) retryKeys.delete(retryIdentity);
    const error = normalizeContentOpsError(payload, response.headers.get("X-Request-ID") ?? crypto.randomUUID());
    throw new ContentOpsApiError(workflowMessage(error.error, error.code), error.code, error.requestId);
  }
  if (retryIdentity) retryKeys.delete(retryIdentity);
  return payload;
}

function mutation(body: Record<string, unknown>, requestKey?: string): RequestInit {
  return { method: "POST", body: JSON.stringify({ ...body, idempotency_key: requestKey ?? crypto.randomUUID() }) };
}

export async function listContentItems(status?: ContentWorkflowStatus | "published", q = "", offset = 0): Promise<ContentItemListResponse> {
  const query = new URLSearchParams({ limit: "100" });
  if (status && status !== "published") query.set("status", status);
  if (status === "published" || status === "approved") query.set("published", String(status === "published"));
  if (q.trim()) query.set("q", q.trim());
  if (offset) query.set("offset", String(offset));
  return normalizeContentItemList(await request(`/content-items?${query}`));
}

export async function getContentItem(contentItemId: string): Promise<ContentItemDetail> {
  return normalizeContentItemDetail(await request(`/content-items/${encodeURIComponent(contentItemId)}`));
}

export async function captureIdea(rawIdea: string, title?: string, requestKey?: string): Promise<ContentItemDetail> {
  return normalizeContentItemDetail(
    await request(
      "/content-items/ideas",
      mutation({ raw_idea: rawIdea, title: title?.trim() || null }, requestKey)
    )
  );
}

export async function captureResearch(
  topic: string,
  researchNotes: string,
  sourceUrls: string[],
  requestKey?: string
): Promise<ContentItemDetail> {
  return normalizeContentItemDetail(
    await request(
      "/content-items/research",
      mutation({ topic, research_notes: researchNotes, source_urls: sourceUrls }, requestKey)
    )
  );
}

export async function addSource(item: ContentItemDetail, url: string, note: string) {
  return normalizeContentItemDetail(await request(
    `/content-items/${encodeURIComponent(item.id)}/sources`,
    mutation({ url, note, expected_current_version_id: item.currentVersionId ?? "source" })
  ));
}

export async function saveDraftVersion(
  contentItemId: string,
  body: string,
  changeSummary: string,
  expectedCurrentVersionId: string
): Promise<ContentItemDetail> {
  return normalizeContentItemDetail(
    await request(
      `/content-items/${encodeURIComponent(contentItemId)}/versions`,
      mutation({ body, change_summary: changeSummary?.trim() || null,
        expected_current_version_id: expectedCurrentVersionId })
    )
  );
}

export async function requestChanges(
  contentItemId: string,
  versionId: string,
  feedback: string
): Promise<ContentItemDetail> {
  return normalizeContentItemDetail(
    await request(
      `/content-items/${encodeURIComponent(contentItemId)}/feedback`,
      mutation({ version_id: versionId, feedback })
    )
  );
}

export async function approveDraft(contentItemId: string, versionId: string, contentHash: string, ownerCode?: string) {
  return withOwnerCode(ownerCode, async (code) => normalizeContentItemDetail(
    await request(
      `/content-items/${encodeURIComponent(contentItemId)}/approval`,
      {
        ...mutation({ version_id: versionId, expected_content_hash: contentHash, human_confirmed: true }),
        headers: code ? { "X-Owner-Code": code } : {}
      }
    )
  ));
}

export async function revokeApproval(contentItemId: string) {
  return normalizeContentItemDetail(
    await request(`/content-items/${encodeURIComponent(contentItemId)}/approval/revoke`, mutation({}))
  );
}

export async function archiveContentItem(contentItemId: string) {
  return normalizeContentItemDetail(
    await request(`/content-items/${encodeURIComponent(contentItemId)}/archive`, mutation({}))
  );
}

export async function setPublicationPlan(
  contentItemId: string,
  versionId: string,
  plannedFor: string,
  timezone: string
) {
  return normalizeContentItemDetail(
    await request(`/content-items/${encodeURIComponent(contentItemId)}/publication-plan`, {
      ...mutation({ version_id: versionId, planned_for: plannedFor, timezone }),
      method: "PUT"
    })
  );
}

export async function acknowledgeSchedule(contentItemId: string, planId: string) {
  return normalizeContentItemDetail(await request(
    `/content-items/${encodeURIComponent(contentItemId)}/publication-plan/${encodeURIComponent(planId)}/acknowledge`,
    mutation({})
  ));
}

export async function confirmExternalSchedule(contentItemId: string, planId: string, versionId: string, note: string) {
  return normalizeContentItemDetail(
    await request(
      `/content-items/${encodeURIComponent(contentItemId)}/publication-plan/confirm-external`,
      mutation({ plan_id: planId, version_id: versionId, confirmation_note: note })
    )
  );
}

export async function markPublished(contentItemId: string, planId: string, versionId: string, note?: string, postUrl?: string) {
  return normalizeContentItemDetail(
    await request(
      `/content-items/${encodeURIComponent(contentItemId)}/publication-plan/mark-published`,
      mutation({ plan_id: planId, version_id: versionId, confirmation_note: note?.trim() || null, post_url: postUrl?.trim() || null })
    )
  );
}

export async function recordDirectPublication(
  contentItemId: string,
  versionId: string,
  timezone: string,
  postUrl?: string,
  note?: string
) {
  return normalizeContentItemDetail(
    await request(
      `/content-items/${encodeURIComponent(contentItemId)}/publication/direct`,
      mutation({
        version_id: versionId,
        timezone,
        post_url: postUrl?.trim() || null,
        confirmation_note: note?.trim() || null
      })
    )
  );
}

export async function recordPerformance(
  contentItemId: string,
  metrics: {
    impressions?: number;
    reactions?: number;
    comments?: number;
    reposts?: number;
    notes?: string;
  }
) {
  return normalizeContentItemDetail(
    await request(
      `/content-items/${encodeURIComponent(contentItemId)}/performance-snapshots`,
      mutation({
        impressions: metrics.impressions ?? null,
        reactions: metrics.reactions ?? null,
        comments: metrics.comments ?? null,
        reposts: metrics.reposts ?? null,
        notes: metrics.notes?.trim() || null
      })
    )
  );
}

export async function getWritingProfile(): Promise<WritingProfile> {
  return normalizeWritingProfile(await request("/writing-profile"));
}

export async function updateWritingProfile(
  styleInstructions: string,
  targetAudience: string,
  language: string
): Promise<WritingProfile> {
  return normalizeWritingProfile(
    await request("/writing-profile", {
      ...mutation({
        style_instructions: styleInstructions,
        target_audience: targetAudience.trim() || null,
        language
      }),
      method: "PUT"
    })
  );
}
