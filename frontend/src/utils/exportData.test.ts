import { afterEach, expect, it, vi } from "vitest";
import { exportCsv, exportJson } from "./exportData";

function mockDownload() {
  vi.useFakeTimers();

  const link = {
    href: "",
    download: "",
    click: vi.fn(),
  };

  vi.stubGlobal("document", {
    createElement: vi.fn(() => link),
  });

  const createUrl = vi
    .spyOn(URL, "createObjectURL")
    .mockReturnValue("blob:test");

  const revokeUrl = vi
    .spyOn(URL, "revokeObjectURL")
    .mockImplementation(() => undefined);

  function getBlob(): Blob {
    const blob = createUrl.mock.calls[0]?.[0];

    if (!(blob instanceof Blob)) {
      throw new Error("Expected an exported Blob.");
    }

    return blob;
  }

  return { link, createUrl, revokeUrl, getBlob };
}

afterEach(() => {
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("exports valid JSON and triggers a download", async () => {
  const { link, revokeUrl, getBlob } = mockDownload();
  const records = [{ name: "Test", score: 7 }];

  exportJson(records);

  expect(await getBlob().text()).toBe(JSON.stringify(records, null, 2));

  expect(link.download).toBe("data-forge.json");
  expect(link.click).toHaveBeenCalledTimes(1);
  expect(revokeUrl).not.toHaveBeenCalled();

  vi.advanceTimersByTime(999);
  expect(revokeUrl).not.toHaveBeenCalled();

  vi.advanceTimersByTime(1);
  expect(revokeUrl).toHaveBeenCalledWith("blob:test");
});

it("escapes CSV cells and prevents formula injection", async () => {
  const { link, getBlob } = mockDownload();

  exportCsv([{ name: 'A "quoted"', value: "=1+1", score: -7 }]);

  const blob = getBlob();

  expect(await blob.text()).toBe(
    `"name","value","score"\r\n"A ""quoted""","'=1+1","-7"`,
  );

  const bytes = new Uint8Array(await blob.arrayBuffer());

  expect(Array.from(bytes.slice(0, 3))).toEqual([239, 187, 191]);

  expect(link.download).toBe("data-forge.csv");
  expect(link.click).toHaveBeenCalledTimes(1);
});

it("does not download empty datasets", () => {
  const { createUrl, link } = mockDownload();

  exportJson([]);
  exportCsv([]);

  expect(createUrl).not.toHaveBeenCalled();
  expect(link.click).not.toHaveBeenCalled();
});

it("supports custom download filenames", () => {
  const { link } = mockDownload();
  const records = [{ score: 7 }];

  exportJson(records, "data-forge-users-2026-12-07");
  expect(link.download).toBe("data-forge-users-2026-12-07.json");

  exportCsv(records, "data-forge-users-2026-12-07");
  expect(link.download).toBe("data-forge-users-2026-12-07.csv");
});
