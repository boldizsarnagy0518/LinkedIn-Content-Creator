// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PostPreview } from "@/app/_components/post-preview";
import { StyleReview } from "@/app/_components/style-review";
import { VoicePanel } from "@/app/_components/workflow-inspector";
import { copies, draftKeys, useWorkingCopies } from "@/app/_hooks/use-working-copies";
import { useContentOpsWorkspace } from "@/app/_hooks/use-contentops-workspace";
import * as api from "@/lib/contentops-api";
import { buildBrief, isWorkingCopy, workspaceKey, type BriefOptions } from "@/lib/workspace-drafts";
import type { AuthorMemory, ContentItemListResponse } from "@/types/content";
import { item } from "./fixtures";

vi.mock("@/app/_components/modal", () => ({ Modal: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
const profile = { styleInstructions: "Plain English", targetAudience: "Engineers", language: "en", updatedAt: "now" };
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

it("limits manual and MCP handoffs to selected context and the latest draft", () => {
  const idea = item("testing", ["PRIVATE_HISTORY", "Latest"]);
  idea.feedback.push({ id: "1", contentItemId: idea.id, versionId: idea.currentVersionId!, message: "Specific feedback", createdAt: "" });
  idea.sources.push({ id: "2", title: null, note: "PRIVATE_NOTE", url: "https://example.org", createdAt: "" });
  const memory: AuthorMemory = {
    background: "PRIVATE_BACKGROUND", facts: "Public fact", revision: "a1", mcp_fields: ["style"],
    past_posts: [{ title: "Used", topics: "", body: "Chosen sample", use_as_example: true },
      { title: "Unused", topics: "", body: "PRIVATE_SAMPLE", use_as_example: false }]
  };
  const options: BriefOptions = { fields: ["facts", "style", "examples"], angles: true,
    sources: false, feedback: true, connected: false, sample: 0 };
  const manual = buildBrief(idea, profile, memory, options);
  for (const word of ["három", "Public fact", "Chosen sample", "Latest", "Specific feedback", "Plain English", "Ne ments semmit"])
    expect(manual).toContain(word);
  expect(manual).not.toMatch(/PRIVATE|Engineers|save_draft_version/);
  expect(buildBrief(idea, profile, memory, { ...options, sample: 1, feedback: false })).not.toMatch(/PRIVATE|Specific/);
  const connected = buildBrief(idea, profile, memory, { ...options, angles: false, connected: true });
  expect(connected).not.toMatch(/PRIVATE|sample|Latest|Public fact/);
  expect(connected).toContain('fields=["style"], max_examples=0');
  expect(connected).toContain("include_sources=false, include_feedback=true");
  expect(connected).toContain(idea.currentVersionId);
  expect(connected).toContain("contentops_save_draft_version");
});

it("keeps other windows and old copies separate and checks again before deleting", () => {
  const base = workspaceKey("one", "draft:multi");
  const other = base + ":tab:other";
  const first = { body: "Earlier", summary: "", baseVersionId: "source" };
  localStorage.setItem(other, JSON.stringify(first));
  localStorage.setItem(base, JSON.stringify(first));
  const { result } = renderHook(() => useWorkingCopies(base, isWorkingCopy));
  expect(result.current.initial).toBeUndefined();
  expect(result.current.others).toHaveLength(2);
  const old = result.current.others.find(r => r.key === other)!;
  act(() => { result.current.persist({ ...first, body: "Here" }); });
  const confirm = vi.spyOn(window, "confirm").mockImplementation(() => {
    localStorage.setItem(other, JSON.stringify({ ...first, body: "Newer" }));
    return true;
  });
  act(() => result.current.remove(old));
  expect(confirm).toHaveBeenCalledOnce();
  expect(copies(base, isWorkingCopy).map(r => r.value.body).sort()).toEqual(["Earlier", "Here", "Newer"]);
  act(() => { result.current.persist(null); });
  expect(copies(base, isWorkingCopy)).toHaveLength(2);
  expect(draftKeys("one").has(base)).toBe(true);
  expect(draftKeys("two").size).toBe(0);
});

it("preserves in-memory work through document changes after a quota failure", () => {
  const base = workspaceKey("one", "draft:quota");
  const spy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("quota"); });
  const open = () => renderHook(() => useWorkingCopies(base, isWorkingCopy));
  const first = open();
  act(() => { first.result.current.persist({ body: "Rescue", summary: "", baseVersionId: "source" }); });
  expect(first.result.current.stored).toBe(false);
  first.unmount();
  const next = open();
  expect(next.result.current.initial?.value.body).toBe("Rescue");
  expect(next.result.current.stored).toBe(false);
  spy.mockRestore();
  act(() => { next.result.current.persist(null); });
  expect(copies(base, isWorkingCopy)).toHaveLength(0);
});

it("shows literal paragraphs, emoji and inert URLs, with browser-local identity", () => {
  const body = "Szűrés 🧪\n\n<a> https://example.org/foo";
  const preview = (account: string) => render(<PostPreview body={body} account={account} label="v3" close={vi.fn()} />);
  const view = preview("one");
  expect(document.querySelector("#post-preview-text")?.textContent).toBe(body);
  expect(screen.queryByRole("link")).toBeNull();
  fireEvent.click(screen.getByText("Mobil"));
  expect(screen.getByRole("article").getAttribute("data-phone")).toBe("true");
  fireEvent.change(screen.getByLabelText("Név"), { target: { value: "Fiktív Szerző" } });
  view.unmount();
  preview("one").unmount();
  preview("two");
  expect(screen.queryByText("Fiktív Szerző")).toBeNull();
});

it("asks the author to select a version pair and separately accept and save a proposed preference", () => {
  const detail = item("x", ["Old", "Intermediate", "Concise"]);
  const versions = detail.versions;
  const view = render(<StyleReview item={detail} close={vi.fn()}/>);
  expect(screen.queryByRole("textbox")).toBeNull();
  fireEvent.change(screen.getByRole("combobox"), { target: { value: versions[0].id } });
  const prompt = (screen.getByRole("textbox") as HTMLTextAreaElement).value;
  expect(prompt).toContain("Old");
  expect(prompt).toContain("Concise");
  expect(prompt).not.toContain("Intermediate");
  view.unmount();
  const save = vi.fn();
  render(<VoicePanel busy={false} profile={profile} onSaveProfile={save} />);
  fireEvent.change(screen.getByLabelText("Egy javasolt szabály"), { target: { value: "Cut generic hooks." } });
  fireEvent.click(screen.getByText("Profil mentése"));
  expect(save).toHaveBeenCalledWith("Plain English", "Engineers", "en");
  fireEvent.click(screen.getByText("Jóváhagyom és hozzáadom"));
  expect(save).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByText("Profil mentése"));
  expect(save).toHaveBeenLastCalledWith("Plain English\nCut generic hooks.", "Engineers", "en");
});

it("ignores an older search response and keeps the selected document while paging and filtering", async () => {
  vi.spyOn(api, "getWritingProfile").mockResolvedValue(profile);
  vi.spyOn(api, "getContentItem").mockImplementation(async id => item(id));
  const list = vi.spyOn(api, "listContentItems").mockResolvedValue({ items: [item("open")], count: 1 });
  const { result } = renderHook(() => useContentOpsWorkspace());
  await waitFor(() => expect(result.current.detail?.id).toBe("open"));
  const stale = Promise.withResolvers<ContentItemListResponse>();
  list.mockReturnValueOnce(stale.promise).mockResolvedValue({ items: [item("found")], count: 1, hasMore: true });
  act(() => result.current.search("old", 0, true));
  await act(async () => result.current.search("new", 100, true));
  expect(list).toHaveBeenLastCalledWith(undefined, "new", 100);
  await act(async () => stale.resolve({ items: [item("stale")], count: 1 }));
  expect(result.current.items[0].id).toBe("found");
  expect(result.current.hasMore).toBe(true);
  await act(async () => result.current.setFilter("archived"));
  expect(list).toHaveBeenLastCalledWith("archived", "new", 0);
  expect(result.current.detail?.id).toBe("open");
});
