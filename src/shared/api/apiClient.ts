import ky from "ky";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL;

if (!API_BASE_URL?.startsWith("http")) {
  throw new Error(
    "NEXT_PUBLIC_API_BASE_URL을 http로 시작하는 주소로 설정해 주세요.",
  );
}

export const apiClient = ky.create({
  baseUrl: API_BASE_URL,
  timeout: 10_000,
  retry: 0,
});
