import { afterEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/workflow/[...path]/route";

const createClient = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: createClient }));

afterEach(() => {
  vi.unstubAllGlobals();
  createClient.mockReset();
});

const origin = "http://127.0.0.1:3000";
function submit(action: string, from = origin) {
  const request = new Request(`${origin}/api/workflow/content-items/item/${action}`, {
    method: "POST",
    headers: { Host: "127.0.0.1:3000", Origin: from, "X-Owner-Code": "test-code" },
    body: JSON.stringify({ human_confirmed: true })
  });
  return POST(request, { params: Promise.resolve({ path: ["content-items", "item", action] }) });
}

it("blocks cross-origin writes before calling the API", async () => {
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  expect((await submit("approval", "https://example.invalid")).status).toBe(403);
  expect((await submit("approval", "null")).status).toBe(403);
  expect(fetcher).not.toHaveBeenCalled();
});

it("passes the approval code only on the local approval route and never echoes it", async () => {
  const headers: Headers[] = [];
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init: RequestInit) => {
    headers.push(new Headers(init.headers));
    return Response.json({ detail: "private rejection" }, { status: 403 });
  }));
  createClient.mockResolvedValue(null);
  const rejected = await submit("approval");
  expect(rejected.status).toBe(403);
  const payload = await rejected.json();
  expect(payload.code).toBe("owner_code");
  expect(JSON.stringify(payload)).not.toContain("test-code");
  await submit("feedback");
  createClient.mockResolvedValue({ auth: { getSession: async () => ({ data: { session: { access_token: "test-session" } } }) } });
  await submit("approval");
  expect(headers.map((h) => h.get("X-Owner-Code"))).toEqual(["test-code", null, null]);
  expect(headers[2].get("Authorization")).toBe("Bearer test-session");
});
