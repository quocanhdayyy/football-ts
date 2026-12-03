function readApiBase(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error("Thiếu VITE_API_BASE. Hãy cấu hình địa chỉ API trong frontend/.env.local.");
  }

  const raw = value.trim();
  const invalid = () => new Error(
    "VITE_API_BASE phải là URL HTTP(S) đầy đủ, không chứa thông tin đăng nhập, query hoặc fragment.",
  );
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw invalid();
  }
  if (!/^https?:\/\//i.test(raw) || !["http:", "https:"].includes(url.protocol)
    || url.username || url.password || raw.includes("?") || raw.includes("#")) {
    throw invalid();
  }

  return url.href.replace(/\/+$/, "");
}

// Read only the public API setting; never spread import.meta.env into app state.
export const env = Object.freeze({
  apiBase: readApiBase(import.meta.env.VITE_API_BASE),
});
