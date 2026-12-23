export const MAX_RECEIPT_FILE_SIZE_BYTES = 10 * 1024 * 1024;

export type ReceiptValidationFailureReason = "invalidType" | "tooLarge";

export type ReceiptValidationResult =
  | { readonly valid: true }
  | { readonly valid: false; readonly reason: ReceiptValidationFailureReason };

export function validateReceiptFile(file: File): ReceiptValidationResult {
  const mimeType = file.type.trim().toLowerCase();
  const isSafeImageMime =
    mimeType.startsWith("image/") && mimeType !== "image/svg+xml";

  if (!isSafeImageMime) {
    return { valid: false, reason: "invalidType" };
  }

  if (file.size <= 0 || file.size > MAX_RECEIPT_FILE_SIZE_BYTES) {
    return { valid: false, reason: "tooLarge" };
  }

  return { valid: true };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Failed to read file as a data URL"));
      }
    };

    reader.onerror = () => {
      reject(new Error("Failed to read image file"));
    };

    reader.readAsDataURL(file);
  });
}

function loadImageElement(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();

    image.onload = () => {
      resolve(image);
    };

    image.onerror = () => {
      reject(new Error("Failed to decode image file"));
    };

    image.src = dataUrl;
  });
}

export async function compressImageToDataUrl(
  file: File,
  maxDimension = 1200,
  quality = 0.82,
): Promise<string> {
  const validation = validateReceiptFile(file);
  if (!validation.valid) {
    throw new Error(
      validation.reason === "invalidType"
        ? "File must be a valid raster image"
        : "Image file exceeds the 10 MB size limit",
    );
  }

  if (!Number.isFinite(maxDimension) || maxDimension <= 0) {
    throw new Error("maxDimension must be a positive number");
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const image = await loadImageElement(rawDataUrl);

  const sourceWidth = image.naturalWidth || image.width;
  const sourceHeight = image.naturalHeight || image.height;
  if (sourceWidth <= 0 || sourceHeight <= 0) {
    throw new Error("Image has invalid dimensions");
  }

  const longestEdge = Math.max(sourceWidth, sourceHeight);
  const scale = longestEdge > maxDimension ? maxDimension / longestEdge : 1;
  const targetWidth = Math.max(1, Math.round(sourceWidth * scale));
  const targetHeight = Math.max(1, Math.round(sourceHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Unable to initialize 2D canvas context");
  }

  context.drawImage(image, 0, 0, targetWidth, targetHeight);

  const outputType = file.type === "image/png" ? "image/png" : "image/jpeg";
  return canvas.toDataURL(outputType, quality);
}
