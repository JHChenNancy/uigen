// @vitest-environment node
import { test, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// Mock server-only so it doesn't throw outside Next.js server context
vi.mock("server-only", () => ({}));

// In-memory cookie store shared between createSession/getSession/deleteSession
const cookieStore = new Map<string, string>();

vi.mock("next/headers", () => ({
  cookies: () => ({
    get: (name: string) => {
      const value = cookieStore.get(name);
      return value ? { name, value } : undefined;
    },
    set: (name: string, value: string) => {
      cookieStore.set(name, value);
    },
    delete: (name: string) => {
      cookieStore.delete(name);
    },
  }),
}));

// Import after mocks are set up
const { createSession, getSession, deleteSession, verifySession } =
  await import("@/lib/auth");

beforeEach(() => {
  cookieStore.clear();
});

test("createSession sets an auth-token cookie", async () => {
  await createSession("user-1", "user@example.com");
  expect(cookieStore.has("auth-token")).toBe(true);
  expect(cookieStore.get("auth-token")).toBeTruthy();
});

test("getSession returns null when no cookie is set", async () => {
  const session = await getSession();
  expect(session).toBeNull();
});

test("getSession returns session payload after createSession", async () => {
  await createSession("user-1", "user@example.com");

  const session = await getSession();
  expect(session).not.toBeNull();
  expect(session?.userId).toBe("user-1");
  expect(session?.email).toBe("user@example.com");
});

test("getSession returns null for a tampered token", async () => {
  cookieStore.set("auth-token", "not.a.valid.jwt");
  const session = await getSession();
  expect(session).toBeNull();
});

test("deleteSession removes the auth-token cookie", async () => {
  await createSession("user-1", "user@example.com");
  expect(cookieStore.has("auth-token")).toBe(true);

  await deleteSession();
  expect(cookieStore.has("auth-token")).toBe(false);
});

test("getSession returns null after deleteSession", async () => {
  await createSession("user-1", "user@example.com");
  await deleteSession();
  const session = await getSession();
  expect(session).toBeNull();
});

test("verifySession returns session payload from a valid request cookie", async () => {
  await createSession("user-2", "other@example.com");
  const token = cookieStore.get("auth-token")!;

  const request = new NextRequest("http://localhost/", {
    headers: { cookie: `auth-token=${token}` },
  });

  const session = await verifySession(request);
  expect(session).not.toBeNull();
  expect(session?.userId).toBe("user-2");
  expect(session?.email).toBe("other@example.com");
});

test("verifySession returns null when no cookie is present", async () => {
  const request = new NextRequest("http://localhost/");
  const session = await verifySession(request);
  expect(session).toBeNull();
});

test("verifySession returns null for a tampered token", async () => {
  const request = new NextRequest("http://localhost/", {
    headers: { cookie: "auth-token=tampered.token.value" },
  });
  const session = await verifySession(request);
  expect(session).toBeNull();
});
