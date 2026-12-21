// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { diffText } from "@/app/_components/document-tools";
import { HostHandoff } from "@/app/_components/host-handoff";
import * as api from "@/lib/contentops-api";
import { DraftEditor } from "@/app/_components/draft-editor";
import { CaptureDialog } from "@/app/_components/capture-dialog";
import { WorkflowInspector } from "@/app/_components/workflow-inspector";
import { copies } from "@/app/_hooks/use-working-copies";
import { isWorkingCopy, workspaceKey } from "@/lib/workspace-drafts";
import { item } from "./fixtures";

beforeEach(() => {
  localStorage.clear();
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  api.forgetOwnerCode();
});

function editorProps(detail = item("idea-1", ["Eredeti szöveg"])) {
  return {
    detail,
    account: "test-owner",
    busy: false,
    onSaveVersion: vi.fn().mockResolvedValue(null),
    onArchive: vi.fn(),
    onReviewState: vi.fn(),
    onHandoff: vi.fn(),
    onBack: vi.fn(),
    onCapture: vi.fn()
  };
}

describe("Working copies and review", () => {
  it("allows the first draft without a host model", async () => {
    const props = editorProps(item());
    render(<DraftEditor {...props} />);
    fireEvent.change(screen.getByLabelText("Poszt szövege"), { target: { value: "Saját első szöveg" } });
    fireEvent.click(screen.getByRole("button", { name: "Mentés · v1" }));
    await waitFor(() => expect(props.onSaveVersion).toHaveBeenCalledWith("Saját első szöveg", "", "source"));
    // A failed save must preserve the recovery copy.
    expect(copies(workspaceKey("test-owner", "draft:idea-1"), isWorkingCopy)[0]?.value.body).toBe("Saját első szöveg");
  });

  it("preserves local edits across history navigation and incoming MCP versions", () => {
    const props = editorProps(item("idea-1", ["Első", "Második"]));
    const view = render(<DraftEditor {...props} />);
    fireEvent.change(screen.getByLabelText("Poszt szövege"), { target: { value: "Helyi szerkesztés" } });
    expect(props.onReviewState).toHaveBeenLastCalledWith(
      expect.objectContaining({ canReview: false, dirty: true })
    );
    fireEvent.click(screen.getByRole("button", { name: /Verziók/ }));
    fireEvent.click(screen.getByRole("button", { name: "v1" }));
    expect((screen.getByLabelText("Poszt szövege") as HTMLTextAreaElement).value).toBe("Első");
    expect(props.onReviewState).toHaveBeenLastCalledWith(expect.objectContaining({ canReview: false }));
    fireEvent.click(screen.getByRole("button", { name: /Verziók/ }));
    fireEvent.click(screen.getByRole("button", { name: "v2 · Aktuális" }));
    expect((screen.getByLabelText("Poszt szövege") as HTMLTextAreaElement).value).toBe("Helyi szerkesztés");
    view.rerender(<DraftEditor {...props} detail={item("idea-1", ["Első", "Második", "ChatGPT változat"])} />);
    expect((screen.getByLabelText("Poszt szövege") as HTMLTextAreaElement).value).toBe("Helyi szerkesztés");
    expect(screen.getByText(/Új mentett verzió érkezett/)).toBeTruthy();
    expect((screen.getByRole("button", { name: "Mentés · v4" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("loads a received first draft when there is no local work", () => {
    const props = editorProps(item());
    const view = render(<DraftEditor {...props} />);
    view.rerender(<DraftEditor {...props} detail={item("idea-1", ["Elkészült a draft"])} />);
    expect((screen.getByLabelText("Poszt szövege") as HTMLTextAreaElement).value).toBe("Elkészült a draft");
    expect(props.onReviewState).toHaveBeenLastCalledWith(expect.objectContaining({ canReview: true }));
  });

  it("keeps a working copy when switching documents and does not leak it to another owner", () => {
    const props = editorProps();
    const view = render(<DraftEditor {...props} />);
    fireEvent.change(screen.getByLabelText("Poszt szövege"), { target: { value: "Megőrzött szöveg" } });
    view.rerender(<DraftEditor {...props} detail={item("idea-2")} />);
    view.rerender(<DraftEditor {...props} />);
    expect((screen.getByLabelText("Poszt szövege") as HTMLTextAreaElement).value).toBe("Megőrzött szöveg");
    view.unmount();
    render(<DraftEditor {...props} account="other-owner" />);
    expect((screen.getByLabelText("Poszt szövege") as HTMLTextAreaElement).value).toBe("Eredeti szöveg");
  });

  it("disables approval while the editor is dirty or showing history", () => {
    const noop = vi.fn();
    const props = {
      detail: item("idea-1", ["Szöveg"]),
      panel: "review" as const,
      onPanel: vi.fn(),
      busy: false,
      reviewBlocked: true,
      onRequestChanges: noop,
      onApprove: noop,
      onRevokeApproval: noop,
      onPlan: noop,
      onConfirmExternal: noop,
      onMarkPublished: noop,
      onPublishNow: noop,
      onRecordPerformance: noop,
      onSaveProfile: noop
    };
    const view = render(<WorkflowInspector {...props} />);
    expect((screen.getByRole("button", { name: "v1 jóváhagyása" }) as HTMLButtonElement).disabled).toBe(true);
    view.rerender(<WorkflowInspector {...props} reviewBlocked={false} />);
    fireEvent.click(screen.getByRole("button", { name: "v1 jóváhagyása" }));
    expect(noop).toHaveBeenCalledTimes(1);
  });
});

describe("Publication", () => {
  function inspectorProps(overrides: Partial<ReturnType<typeof item>> = {}) {
    const noop = vi.fn();
    const detail = { ...item("idea-1", ["Kész szöveg"]), ...overrides };
    return {
      detail,
      panel: "review" as const,
      onPanel: vi.fn(),
      busy: false,
      reviewBlocked: false,
      onRequestChanges: noop,
      onApprove: noop,
      onRevokeApproval: noop,
      onPlan: noop,
      onConfirmExternal: noop,
      onMarkPublished: noop,
      onPublishNow: vi.fn().mockResolvedValue(detail),
      onRecordPerformance: noop,
      onSaveProfile: noop
    };
  }
  const approval = {
    id: "approval-1",
    contentItemId: "idea-1",
    versionId: "idea-1-v1",
    contentHash: "1".repeat(64),
    approvedAt: "2026-09-08T11:00:00Z"
  };

  it("requires the local owner code and clears it after an explicit decision", () => {
    const props = inspectorProps();
    render(<WorkflowInspector {...props} local />);
    const button = screen.getByRole("button", { name: "v1 jóváhagyása" }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Jóváhagyási kód"), { target: { value: "abc123" } });
    fireEvent.click(button);
    expect(props.onApprove).toHaveBeenCalledWith("abc123");
    expect(button.disabled).toBe(true);
  });

  it("approves with the code this tab already used and asks again once forgotten", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({})));
    await api.ownerAction("/knowledge/note/access", {}, "abc123");
    const props = inspectorProps();
    render(<WorkflowInspector {...props} local />);
    expect(screen.queryByLabelText("Jóváhagyási kód")).toBeNull();
    const button = screen.getByRole("button", { name: "v1 jóváhagyása" }) as HTMLButtonElement;
    expect(button.disabled).toBe(false);
    fireEvent.click(button);
    expect(props.onApprove).toHaveBeenCalledWith("");
    fireEvent.click(screen.getByRole("button", { name: "Elfelejtés" }));
    await screen.findByLabelText("Jóváhagyási kód");
    expect(button.disabled).toBe(true);
  });

  it("checks the live approval and copies exactly v1 without a plan", async () => {
    const props = inspectorProps({ activeApproval: approval, status: "approved" });
    const check = vi.spyOn(api, "getContentItem").mockResolvedValue(props.detail);
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const view = render(<WorkflowInspector {...props} />);
    const button = screen.getByRole("button", { name: "Jóváhagyott szöveg másolása" }) as HTMLButtonElement;
    fireEvent.click(button);
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("Kész szöveg"));
    check.mockResolvedValue({ ...props.detail, activeApproval: null });
    fireEvent.click(button);
    await screen.findByText(/jóváhagyás megváltozott/);
    expect(writeText).toHaveBeenCalledTimes(1);
    view.rerender(<WorkflowInspector {...props} reviewBlocked />);
    expect(button.disabled).toBe(true);
  });

  it("blocks both plan confirmations from historical or dirty views", () => {
    const props = inspectorProps({
      activeApproval: approval,
      status: "approved",
      publicationPlan: {
        id: "plan-1",
        contentItemId: "idea-1",
        versionId: "idea-1-v1",
        plannedFor: "2099-01-01T10:00:00Z",
        timezone: "Europe/Budapest",
        status: "planned",
        externalConfirmationNote: null,
        publishedAt: null,
        postUrl: null,
        createdAt: "2026-09-08T11:00:00Z",
        updatedAt: "2026-09-08T11:00:00Z"
      }
    });
    render(<WorkflowInspector {...props} reviewBlocked panel="publish" />);

    fireEvent.change(screen.getByLabelText("LinkedIn-időzítés visszaigazolása"), { target: { value: "checked" } });
    for (const name of ["Időzítettem a LinkedInen", "Már közzétettem", "Jóváhagyott szöveg másolása"]) {
      expect((screen.getByRole("button", { name }) as HTMLButtonElement).disabled).toBe(true);
    }
  });

  it("records a post published without a plan only after approval", async () => {
    const unapproved = inspectorProps();
    const view = render(<WorkflowInspector {...unapproved} panel="publish" />);

    expect((screen.getByRole("button", { name: "Most tettem közzé" }) as HTMLButtonElement).disabled).toBe(true);

    const props = inspectorProps({ activeApproval: approval, status: "approved" });
    view.rerender(<WorkflowInspector {...props} panel="publish" />);
    const link = "https://www.linkedin.com/posts/example-activity-1";
    fireEvent.change(screen.getAllByLabelText("A poszt linkje (nem kötelező)")[0], { target: { value: link } });
    fireEvent.click(screen.getByRole("button", { name: "Most tettem közzé" }));
    await waitFor(() => expect(props.onPublishNow).toHaveBeenCalledWith(link, ""));
  });

  it("shows when and where a post was published", () => {
    const props = inspectorProps({
      activeApproval: approval,
      publicationPlan: {
        id: "plan-1",
        contentItemId: "idea-1",
        versionId: "idea-1-v1",
        plannedFor: "2026-09-08T12:00:00Z",
        timezone: "Europe/Budapest",
        status: "published",
        externalConfirmationNote: null,
        publishedAt: "2026-09-08T12:00:00Z",
        postUrl: "https://www.linkedin.com/posts/example-activity-1",
        createdAt: "2026-09-08T12:00:00Z",
        updatedAt: "2026-09-08T12:00:00Z"
      }
    });
    render(<WorkflowInspector {...props} panel="publish" />);

    expect(screen.getByRole("link", { name: "Poszt megnyitása" }).getAttribute("href")).toBe(
      "https://www.linkedin.com/posts/example-activity-1"
    );
    expect(screen.queryByRole("button", { name: "Most tettem közzé" })).toBeNull();
  });
});

describe("Quick capture", () => {
  it.each([
    ["Mentés későbbre", false],
    ["Mentés és AI-kérés", true]
  ])("keeps %s as an explicit intent", async (button, requested) => {
    const onSaved = vi.fn();
    const capture = vi.fn().mockResolvedValue(item());
    render(
      <CaptureDialog
        account="test-owner"
        busy={false}
        onClose={vi.fn()}
        onSaved={onSaved}
        onCaptureIdea={capture}
        onCaptureResearch={vi.fn()}
      />
    );
    fireEvent.change(screen.getByLabelText("Az ötleted"), { target: { value: "Séta közbeni gondolat" } });
    fireEvent.click(screen.getByRole("button", { name: button as string }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ id: "idea-1" }), requested));
    expect(capture).toHaveBeenCalledWith("Séta közbeni gondolat", "", expect.any(String));
    expect(localStorage.getItem(workspaceKey("test-owner", "capture"))).toBeNull();
  });

  it("restores an interrupted capture", () => {
    const props = {
      account: "test-owner",
      busy: false,
      onClose: vi.fn(),
      onSaved: vi.fn(),
      onCaptureIdea: vi.fn(),
      onCaptureResearch: vi.fn()
    };
    const view = render(<CaptureDialog {...props} />);
    fireEvent.change(screen.getByLabelText("Az ötleted"), { target: { value: "Még nem küldtem el" } });
    view.unmount();
    render(<CaptureDialog {...props} />);
    expect((screen.getByLabelText("Az ötleted") as HTMLTextAreaElement).value).toBe("Még nem küldtem el");
  });
});

it("compares v1 against v2 and warns about long text", () => {
  render(<DraftEditor {...editorProps(item("brief", ["Első", "Második"]))} />);
  fireEvent.click(screen.getByRole("button", { name: /Verziók/ }));
  fireEvent.click(screen.getByRole("button", { name: "v1" }));
  fireEvent.click(screen.getByRole("button", { name: "Összehasonlítás" }));
  const articles = screen.getAllByRole("article");
  expect(articles[0].textContent).toContain("Első");
  expect(articles[1].textContent).toContain("Második");
  fireEvent.click(screen.getByRole("button", { name: /Verziók/ }));
  fireEvent.click(screen.getByRole("button", { name: "v2 · Aktuális" }));
  fireEvent.change(screen.getByLabelText("Poszt szövege"), { target: { value: "A".repeat(3001) } });
  expect(screen.getByRole("alert").textContent).toContain("3000");
});

it("previews an editable ordinary chat brief independently of connected tools", () => {
  const idea = item("internal-id", ["Earlier version", "Final revision"]);
  render(<HostHandoff item={idea} profile={null} onClose={vi.fn()} />);
  const text = screen.getByLabelText("AI-asszisztensnek átadható kérés") as HTMLTextAreaElement;
  expect(text.value).toContain(idea.rawInput);
  expect(text.value).toContain("Final revision");
  expect(text.value).not.toContain("Earlier version");
  fireEvent.change(text, { target: { value: "Redacted" } });
  fireEvent.click(screen.getByRole("button", { name: "MCP-kapcsolat" }));
  expect(text.value).toContain("internal-id");
  expect(text.value).not.toContain(idea.rawInput);
  fireEvent.click(screen.getByRole("checkbox"));
  expect(text.value).toContain("Ne ments semmit");
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "ChatGPT / Claude" }));
  expect(text.value).toBe("Redacted");
});

describe("Editorial navigation", () => {
  it.each([
    ["Ősszel\n\n új mérés", "Télen\n\n új mérés és időpont"],
    ["Árvíztűrő tükörfúrógép", "Árvíztűrő tükörfúrógép"],
    ["", "Két  szó!\n"],
    ["hosszú sor\n".repeat(900), "hosszú sor\n".repeat(899)]
  ])("preserves whitespace and text on both sides of a comparison", (left, right) => {
    const diff = diffText(left, right);
    expect(diff.left.map((r) => r.text).join("")).toBe(left);
    expect(diff.right.map((r) => r.text).join("")).toBe(right);
    expect(diff.left.some((r) => r.changed) || diff.right.some((r) => r.changed)).toBe(left !== right);
  });

  it("shows revision differences and cannot approve from comparison", () => {
    const props = editorProps(item("post", ["A régi adat", "Az új adat"]));
    render(<DraftEditor {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Összehasonlítás" }));
    expect(screen.getByText(/régi/).closest("del")).toBeTruthy();
    expect(screen.getByText(/új/).closest("ins")).toBeTruthy();
    expect(props.onReviewState).toHaveBeenLastCalledWith(expect.objectContaining({ canReview: false }));
    expect(screen.queryByRole("button", { name: "Átnézés" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Vissza a szöveghez" }));
    expect(props.onReviewState).toHaveBeenLastCalledWith(expect.objectContaining({ canReview: true }));
  });

  it("Ctrl+S saves only a dirty manuscript and restores the caret on the new revision", async () => {
    const props = editorProps(item("post", ["Első"]));
    const view = render(<DraftEditor {...props} />);
    const input = screen.getByLabelText("Poszt szövege") as HTMLTextAreaElement;
    fireEvent.keyDown(input, { key: "s", ctrlKey: true });
    expect(props.onSaveVersion).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { value: "Második" } });
    input.setSelectionRange(3, 3);
    const saved = item("post", ["Első", "Második"]);
    props.onSaveVersion.mockResolvedValue(saved);
    fireEvent.keyDown(input, { key: "s", ctrlKey: true });
    await waitFor(() => expect(copies(workspaceKey("test-owner", "draft:post"), isWorkingCopy)).toHaveLength(0));
    expect(props.onSaveVersion).toHaveBeenCalledWith("Második", "", "post-v1");
    view.rerender(<DraftEditor {...props} detail={saved} />);
    expect(document.activeElement).toBe(screen.getByLabelText("Poszt szövege"));
    expect((document.activeElement as HTMLTextAreaElement).selectionStart).toBe(3);
  });
});
