import { request } from "./client";
import { USE_MOCK } from "./config";

// Files go straight to S3: POST /uploads/presign returns { uploadUrl, s3Key, url },
// the browser PUTs the file to uploadUrl, then the s3Key (or url) is sent to the
// KYC or product endpoint. In demo mode photos are shrunk and kept in the browser.
const LIMITS = {
  product_image: { types: ["image/jpeg", "image/png", "image/webp"], bytes: 5 * 1024 * 1024, text: "JPG, PNG or WebP, up to 5 MB" },
  store_logo: { types: ["image/jpeg", "image/png", "image/webp"], bytes: 5 * 1024 * 1024, text: "JPG, PNG or WebP, up to 5 MB" },
  kyc_document: { types: ["application/pdf", "image/jpeg", "image/png"], bytes: 10 * 1024 * 1024, text: "PDF, JPG or PNG, up to 10 MB" },
};

export function uploadHint(purpose) {
  return LIMITS[purpose].text;
}

export function checkFile(file, purpose) {
  const limit = LIMITS[purpose];
  if (!limit.types.includes(file.type)) return `${file.name}: use ${limit.text.split(",")[0].replace(" or", ",")} files.`;
  if (file.size > limit.bytes) return `${file.name}: the file is larger than ${limit.bytes / 1024 / 1024} MB.`;
  return "";
}

function shrinkImage(file, size = 640) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error(`${file.name} is not a readable image.`));
      img.onload = () => {
        const scale = Math.min(1, size / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const context = canvas.getContext("2d");
        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// Returns { s3Key, url } for a file that is now stored.
export async function uploadFile(file, purpose) {
  const problem = checkFile(file, purpose);
  if (problem) throw new Error(problem);
  const { data } = await request("POST", "/uploads/presign", {
    body: { purpose, fileName: file.name, contentType: file.type, sizeBytes: file.size },
  });
  if (USE_MOCK) {
    const url = file.type.startsWith("image/") ? await shrinkImage(file) : "";
    return { s3Key: data.s3Key, url, fileName: file.name };
  }
  const put = await fetch(data.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
  if (!put.ok) throw new Error(`Upload of ${file.name} failed (${put.status}).`);
  return { s3Key: data.s3Key, url: data.url || "", fileName: file.name };
}
