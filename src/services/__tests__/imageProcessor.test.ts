import { describe, expect, it } from "vitest";
import {
  compressImageToDataUrl,
  MAX_RECEIPT_FILE_SIZE_BYTES,
  validateReceiptFile,
} from "../imageProcessor";

describe("imageProcessor", () => {
  it("accepts valid raster receipt images within the 10 MB limit", () => {
    const file = new File(["binary-image-bytes"], "receipt.jpg", {
      type: "image/jpeg",
    });
    expect(validateReceiptFile(file)).toEqual({ valid: true });
  });

  it("rejects non-image files and SVG images", () => {
    const pdf = new File(["%PDF-1.7"], "receipt.pdf", {
      type: "application/pdf",
    });
    expect(validateReceiptFile(pdf)).toEqual({
      valid: false,
      reason: "invalidType",
    });

    const svg = new File(["<svg></svg>"], "receipt.svg", {
      type: "image/svg+xml",
    });
    expect(validateReceiptFile(svg)).toEqual({
      valid: false,
      reason: "invalidType",
    });
  });

  it("rejects empty files and files exceeding 10 MB", () => {
    const empty = new File([], "empty.png", { type: "image/png" });
    expect(validateReceiptFile(empty)).toEqual({
      valid: false,
      reason: "tooLarge",
    });

    const oversized = new File(["a"], "huge.png", { type: "image/png" });
    Object.defineProperty(oversized, "size", {
      value: MAX_RECEIPT_FILE_SIZE_BYTES + 1,
    });
    expect(validateReceiptFile(oversized)).toEqual({
      valid: false,
      reason: "tooLarge",
    });
  });

  it("rejects compressImageToDataUrl for invalid MIME types or invalid dimensions", async () => {
    const pdf = new File(["%PDF-1.7"], "receipt.pdf", {
      type: "application/pdf",
    });
    await expect(compressImageToDataUrl(pdf, 800)).rejects.toThrow(
      /valid raster image/i,
    );

    const validImage = new File(["img"], "receipt.jpg", { type: "image/jpeg" });
    await expect(compressImageToDataUrl(validImage, 0)).rejects.toThrow(
      /positive number/i,
    );
  });
});
