import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  after: vi.fn(),
  send: vi.fn(),
  config: undefined as unknown,
  findUser: vi.fn(),
  updateUser: vi.fn(),
  findToken: vi.fn(),
  createToken: vi.fn(),
  deleteToken: vi.fn(),
}));
vi.mock("next/server", async (original) => ({ ...(await original<object>()), after: m.after }));
vi.mock("resend", () => ({ Resend: class { emails = { send: m.send }; } }));
vi.mock("next-auth", async () => ({
  AuthError: (await import("@auth/core/errors")).AuthError,
  default: (config: unknown) => {
    m.config = config;
    return {};
  },
}));
vi.mock("next-auth/providers/resend", () => import("@auth/core/providers/resend"));
vi.mock("next-auth/providers/credentials", () => import("@auth/core/providers/credentials"));
vi.mock("@auth/prisma-adapter", () => ({
  PrismaAdapter: () => ({
    getUserByEmail: async () => null,
    createVerificationToken: async (token: unknown) => token,
    ...Object.fromEntries(
      ["getUser", "getUserByAccount", "updateUser", "linkAccount", "createUser", "useVerificationToken"].map(
        (name) => [name, () => null]
      )
    ),
  }),
}));
vi.mock("@/lib/db", () => ({
  db: {
    user: { findUnique: m.findUser, update: m.updateUser },
    passwordResetToken: {
      findUnique: m.findToken,
      create: m.createToken,
      delete: m.deleteToken,
      deleteMany: vi.fn(),
    },
  },
}));

import { Auth, raw, skipCSRFCheck, type AuthConfig } from "@auth/core";
import bcrypt from "bcryptjs";
import { NextRequest } from "next/server";
import "@/lib/auth";
import { POST as forgot } from "@/app/api/auth/forgot-password/route";
import { POST as reset } from "@/app/api/auth/reset-password/route";

const wait = () => new Promise((resolve) => setTimeout(resolve, 30));
const outcomes = {
  sent: async () => (await wait(), { data: { id: "1" }, error: null }),
  rejected: async () => (await wait(), { data: null, error: { name: "validation_error", message: "not verified" } }),
  unreachable: async () => {
    await wait();
    throw new Error("network down");
  },
};
let log: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.resetAllMocks();
  log = vi.spyOn(console, "error").mockImplementation(() => {});
});
const post = (body: object) =>
  new NextRequest("https://app.test/api", { method: "POST", body: JSON.stringify(body) });

describe("sign-in link", () => {
  const request = (callbackUrl: string) =>
    Auth(
      new Request("https://app.test/api/auth/signin/resend", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ email: "a@app.test", callbackUrl }),
      }),
      { ...(m.config as AuthConfig), secret: "s", trustHost: true, basePath: "/api/auth", raw, skipCSRFCheck }
    );

  it.each([
    ["/en/dashboard", /sign in/i],
    ["/es/dashboard", /inicia/i],
  ])("is sent in the visitor's language: %s", async (callbackUrl, subject) => {
    m.send.mockImplementation(outcomes.sent);
    expect((await request(callbackUrl)).redirect).toContain("verify-request");
    expect(m.send).toHaveBeenCalledOnce();
    expect(m.send.mock.calls[0][0].subject).toMatch(subject);
  });

  it.each(["rejected", "unreachable"] as const)("tells the sign-in page when the email is %s", async (outcome) => {
    m.send.mockImplementation(outcomes[outcome]);
    await expect(request("/en/dashboard")).rejects.toMatchObject({ type: "EmailSignin" });
    expect(log).toHaveBeenCalledWith("[auth] sign-in email failed", expect.any(Error));
  });
});

describe("forgot password", () => {
  const user = { id: "u1", email: "a@app.test", password: "hash", locale: "en" };
  async function ask(found: object | null) {
    m.findUser.mockResolvedValue(found);
    const res = await forgot(post({ email: " A@app.test " }));
    const sentBeforeReply = m.send.mock.calls.length;
    for (const [task] of m.after.mock.calls) await task();
    return { reply: { status: res.status, body: await res.json() }, sentBeforeReply };
  }
  const reply = { status: 200, body: { success: true } };

  it("emails a one-hour link after the reply", async () => {
    m.send.mockImplementation(outcomes.sent);
    expect(await ask(user)).toEqual({ reply, sentBeforeReply: 0 });
    const { token, expires } = m.createToken.mock.calls[0][0].data;
    expect(m.send.mock.calls[0][0].html).toContain(`https://app.test/auth/reset-password?token=${token}`);
    expect(expires.getTime() - Date.now()).toBeGreaterThan(59 * 60 * 1000);
    expect(expires.getTime() - Date.now()).toBeLessThanOrEqual(60 * 60 * 1000);
  });

  it("gives the same reply when there is no account", async () => {
    expect((await ask(null)).reply).toEqual(reply);
    expect(m.send).not.toHaveBeenCalled();
  });

  it.each(["rejected", "unreachable"] as const)("gives the same reply, but logs it, when %s", async (outcome) => {
    m.send.mockImplementation(outcomes[outcome]);
    expect((await ask(user)).reply).toEqual(reply);
    expect(log).toHaveBeenCalledWith("[forgot-password] reset email failed", expect.any(Error));
  });
});

describe("reset password", () => {
  const record = (expires: number) => ({ email: "a@app.test", token: "t", expires: new Date(Date.now() + expires) });

  it("saves a hashed password and uses up the link", async () => {
    m.findToken.mockResolvedValue(record(1000));
    expect((await reset(post({ token: "t", password: "new-password" }))).status).toBe(200);
    const { data } = m.updateUser.mock.calls[0][0];
    expect(await bcrypt.compare("new-password", data.password)).toBe(true);
    expect(m.deleteToken).toHaveBeenCalledWith({ where: { token: "t" } });
  });

  it.each([
    ["expired link", record(-1000), "new-password"],
    ["unknown link", null, "new-password"],
    ["short password", record(1000), "short"],
  ])("refuses: %s", async (_name, found, password) => {
    m.findToken.mockResolvedValue(found);
    expect((await reset(post({ token: "t", password }))).status).toBe(400);
    expect(m.updateUser).not.toHaveBeenCalled();
  });
});
