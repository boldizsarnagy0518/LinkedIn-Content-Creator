// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AccessDialog } from "@/app/_components/access-dialog";
import { parsePastedNotes } from "@/app/_components/notebook";
import { forgetItem } from "@/app/_hooks/use-working-copies";
import { forgetOwnerCode, ownerAction, ownerCodeRemembered } from "@/lib/contentops-api";
import { buildBrief, workspaceKey } from "@/lib/workspace-drafts";
import { item } from "./fixtures";

vi.mock("@/app/_components/modal", () => ({ Modal: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  forgetOwnerCode();
});

it("keeps paragraphs and accepts dates and evidence per pasted note", () => {
  const notes = parsePastedNotes("2025-03-20\r\nhttps://example.org/a\r\nElső\r\n\r\nMásodik\r\n---\r\nÚj jegyzet", false, "2025-04-01");
  expect(notes).toHaveLength(2);
  expect(notes[0]).toMatchObject({ body: "Első\n\nMásodik", experienced_on: "2025-03-20",
    evidence: [{ url: "https://example.org/a", note: "" }] });
  expect(notes[1]).toMatchObject({ kind: "experience", experienced_on: "2025-04-01", evidence: [] });
  expect(parsePastedNotes("Poszt\n---\n", true, "")[0]).toMatchObject({ kind: "published_post", experienced_on: "" });
  expect(parsePastedNotes("Poszt\n---\n", true, "")[1].body).toBe("");
});

it("keeps drafts for other items and accounts when purging a deleted post", () => {
  const keys = [workspaceKey("one", "draft:x"), workspaceKey("one", "draft:x:tab:y"), workspaceKey("one", "last-open"),
    workspaceKey("one", "draft:xy"), workspaceKey("two", "draft:x")];
  keys.forEach(key => localStorage.setItem(key, JSON.stringify("x")));
  expect(forgetItem("one", "x")).toBe(true);
  expect(keys.map(key => localStorage.getItem(key))).toEqual([null, null, null, '"x"', '"x"']);
});

it("refuses a generated brief unless AI access is explicit", () => {
  const post = item();
  const options = { angles: false, connected: false, fields: [], sample: -1, sources: true, feedback: true };
  post.access.ai_allowed = false;
  expect(buildBrief(post, null, null, options)).toBe("");
  post.access.ai_allowed = true;
  post.access.publication_allowed = false;
  expect(buildBrief(post, null, null, options)).toContain("Belső vázlatot");
});

it("asks for the owner code and never infers publication from AI access", async () => {
  const sent = vi.fn<(url: string, init: RequestInit) => Promise<Response>>().mockResolvedValue(Response.json({}));
  vi.stubGlobal("fetch", sent);
  const post = item("fixture");
  post.access = { confidentiality: "private", ai_allowed: false, publication_allowed: false };
  const saved = vi.fn();
  render(<AccessDialog local notebook item={post} saved={saved} erased={vi.fn()} close={vi.fn()}/>);
  const ai = screen.getByLabelText("AI-hozzáférés") as HTMLInputElement;
  expect(ai.disabled).toBe(true);
  fireEvent.click(screen.getByText("Megosztható"));
  fireEvent.click(ai);
  const save = screen.getByText("Engedélyek mentése");
  fireEvent.click(save);
  expect(sent).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Tulajdonosi kód"), { target: { value: "test-owner" } });
  fireEvent.click(save);
  await waitFor(() => expect(saved).toHaveBeenCalledOnce());
  const [url, init] = sent.mock.calls[0];
  expect(url).toBe("/api/workflow/knowledge/fixture/access");
  expect(new Headers(init.headers).get("X-Owner-Code")).toBe("test-owner");
  expect(JSON.parse(String(init.body))).toEqual({
    expected: post.updatedAt, access: { confidentiality: "shareable", ai_allowed: true, publication_allowed: false }
  });
});

it("reuses a working owner code in this tab until it is rejected or forgotten", async () => {
  const sent = vi.fn<(url: string, init: RequestInit) => Promise<Response>>().mockResolvedValue(Response.json({}));
  vi.stubGlobal("fetch", sent);
  const post = item("fixture");
  post.access = { confidentiality: "shareable", ai_allowed: false, publication_allowed: false };
  const saved = vi.fn();
  const first = render(<AccessDialog local item={post} saved={saved} erased={vi.fn()} close={vi.fn()}/>);
  fireEvent.click(screen.getByLabelText("AI-hozzáférés"));
  fireEvent.change(screen.getByLabelText("Tulajdonosi kód"), { target: { value: " test-owner " } });
  fireEvent.click(screen.getByText("Engedélyek mentése"));
  await waitFor(() => expect(saved).toHaveBeenCalledOnce());
  expect(ownerCodeRemembered()).toBe(true);
  first.unmount();

  render(<AccessDialog local item={post} saved={saved} erased={vi.fn()} close={vi.fn()}/>);
  expect(screen.queryByLabelText("Tulajdonosi kód")).toBeNull();
  screen.getByText(/ez a lap megjegyezte/);
  fireEvent.click(screen.getByLabelText("Külső poszthoz felhasználható"));
  fireEvent.click(screen.getByText("Engedélyek mentése"));
  await waitFor(() => expect(saved).toHaveBeenCalledTimes(2));
  expect(sent.mock.calls.map(([, init]) => new Headers(init.headers).get("X-Owner-Code")))
    .toEqual(["test-owner", "test-owner"]);
  expect(sent.mock.calls[1][0]).toBe("/api/workflow/content-items/fixture/access");

  fireEvent.click(screen.getByText("Elfelejtés"));
  expect(ownerCodeRemembered()).toBe(false);
  screen.getByLabelText("Tulajdonosi kód");
});

it("forgets a code the restarted API rejects and never sends one to ordinary requests", async () => {
  const sent = vi.fn<(url: string, init: RequestInit) => Promise<Response>>()
    .mockResolvedValueOnce(Response.json({}))
    .mockResolvedValueOnce(Response.json({ error: "Hibás jóváhagyási kód.", code: "owner_code" }, { status: 403 }));
  vi.stubGlobal("fetch", sent);
  await ownerAction("/knowledge/a/access", {}, "old-code");
  expect(ownerCodeRemembered()).toBe(true);
  await expect(ownerAction("/knowledge/a/erase", {})).rejects.toThrow("Hibás jóváhagyási kód.");
  expect(new Headers(sent.mock.calls[1][1].headers).get("X-Owner-Code")).toBe("old-code");
  expect(ownerCodeRemembered()).toBe(false);
});
