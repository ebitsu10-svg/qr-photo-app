// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { UploadForm } from "@/app/[lang]/upload/[slug]/_components/UploadForm";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";

const MB = 1024 * 1024;
const VERCEL_BODY_LIMIT = 4.5 * MB;
const photos = (count: number, size: number) =>
  Array.from({ length: count }, () => new File([new Uint8Array(size)], "image.jpg", { type: "image/jpeg" }));

let requests: File[][];
let respond: (files: File[], request: number) => Response;
const json = (body: object, status = 200) => new Response(JSON.stringify(body), { status });
const accept = (files: File[]) =>
  json({ results: files.map((f, index) => ({ index, filename: f.name, url: "x" })), errors: [] });

beforeEach(() => {
  requests = [];
  respond = accept;
  vi.stubGlobal("fetch", async (_url: string, init: { body: FormData }) => {
    const files = init.body.getAll("files") as File[];
    requests.push(files);
    return respond(files, requests.length);
  });
  // jsdom can't decode images. Failing makes the form send the original file,
  // which lets each test choose exact sizes.
  vi.stubGlobal("Image", class {
    onerror?: () => void;
    set src(_: string) {
      queueMicrotask(() => this.onerror?.());
    }
  });
  URL.createObjectURL = () => "blob:test";
  URL.revokeObjectURL = () => {};
  const { container } = render(<UploadForm slug="party" eventName="Party" t={en.upload} />);
  input = container.querySelector("input")!;
});
afterEach(cleanup);

let input: HTMLInputElement;
const pick = (files: File[]) => fireEvent.change(input, { target: { files } });
const drop = (files: File[]) => fireEvent.drop(input.parentElement!, { dataTransfer: { files } });
async function send() {
  fireEvent.click(screen.getByRole("button", { name: /^Upload \d+ photo/ }));
  await waitFor(() => expect(document.querySelector("button[disabled]")).toBeNull());
}
const previews = () => screen.queryAllByRole("img").length;

describe("guest upload form", () => {
  it("splits a large batch into requests Vercel accepts, losing nothing", async () => {
    pick(photos(10, 1.5 * MB));
    await send();
    expect(requests.length).toBeGreaterThan(1);
    expect(requests.flat()).toHaveLength(10);
    for (const files of requests) {
      expect(files.reduce((sum, f) => sum + f.size, 0)).toBeLessThan(VERCEL_BODY_LIMIT);
    }
    expect(screen.getByText(/10 photos uploaded to Party/)).toBeTruthy();
  });

  it("sends a small batch as one request", async () => {
    pick(photos(5, 0.5 * MB));
    await send();
    expect(requests).toHaveLength(1);
  });

  it("uploads dropped photos", async () => {
    drop(photos(2, 1000));
    await send();
    expect(requests.flat()).toHaveLength(2);
  });

  it("keeps only the failed photo selected, and retries just that one", async () => {
    respond = (files) =>
      json({
        results: files.slice(1).map((f, i) => ({ index: i + 1, filename: f.name, url: "x" })),
        errors: [{ index: 0, filename: files[0].name, code: "failed", error: "bad photo" }],
      });
    pick(photos(4, 1000));
    await send();
    expect(screen.getByText(/3 photos uploaded to Party/)).toBeTruthy();
    expect(previews()).toBe(1);

    respond = accept;
    await send();
    expect(requests[1]).toHaveLength(1);
    expect(previews()).toBe(0);
  });

  it.each([
    ["English", en.upload, /^Upload/],
    ["Spanish", es.upload, /^Subir/],
  ])("explains failed photos in plain %s, never the server's own text", async (_name, t, button) => {
    cleanup();
    const { container } = render(<UploadForm slug="party" eventName="Party" t={t} />);
    respond = (files) =>
      json({
        results: [],
        errors: ["failed", "unsupported"].map((code, index) => ({
          index, filename: files[index].name, code, error: "ECONNRESET r2.internal",
        })),
      });
    fireEvent.change(container.querySelector("input")!, { target: { files: photos(2, 1000) } });
    fireEvent.click(screen.getByRole("button", { name: button }));
    await waitFor(() => expect(container.textContent).toContain(t.photoFailed));
    expect(container.textContent).toContain(t.unsupportedType);
    expect(container.textContent).not.toContain("ECONNRESET");
  });

  it.each([
    ["English", en.upload, /^Upload/],
    ["Spanish", es.upload, /^Subir/],
  ])("explains a rejected upload in %s", async (_name, t, button) => {
    const cases = [
      ["rateLimited", 429, t.rejected.rateLimited],
      ["eventMissing", 404, t.rejected.eventMissing],
      ["eventClosed", 403, t.rejected.eventClosed],
      ["eventFull", 403, t.rejected.eventFull],
      ["accountFull", 403, t.rejected.accountFull],
      [undefined, 500, t.serverError],
    ] as const;
    for (const [code, status, message] of cases) {
      cleanup();
      const { container } = render(<UploadForm slug="party" eventName="Party" t={t} />);
      respond = () => json({ code, error: "server text" }, status);
      fireEvent.change(container.querySelector("input")!, { target: { files: photos(1, 1000) } });
      fireEvent.click(screen.getByRole("button", { name: button }));
      await waitFor(() => expect(container.textContent).toContain(message));
      expect(container.textContent).not.toContain("server text");
    }
  });

  it("stops when rate limited, keeping the unsent photos", async () => {
    respond = (files, request) => (request === 1 ? accept(files) : json({ code: "rateLimited", error: "x" }, 429));
    pick(photos(9, 1.3 * MB)); // three requests of three
    await send();
    expect(requests).toHaveLength(2);
    expect(previews()).toBe(6);
    expect(screen.getAllByText(/Too many uploads/)).toHaveLength(6);
  });

  it("handles a rejection that isn't JSON", async () => {
    respond = () => new Response("Request Entity Too Large", { status: 413 });
    pick(photos(1, 1000));
    await send();
    expect(screen.getByText(/Network error.*413/)).toBeTruthy();
    expect(previews()).toBe(1);
  });

  it("explains an oversized photo instead of sending it", async () => {
    pick([...photos(1, 6 * MB), ...photos(1, 1000)]);
    await send();
    expect(requests.flat()).toHaveLength(1);
    expect(screen.getByText(new RegExp(en.upload.fileTooLarge))).toBeTruthy();
  });
});
