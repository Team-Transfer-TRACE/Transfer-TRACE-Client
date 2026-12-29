import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// globals.css에 추가한 토큰을 등록한다.
// 등록하지 않으면 text-body 같은 글자 크기를 색상으로 오해해 text-primary와 함께 쓸 때 지운다.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["title", "heading", "body", "caption"],
      radius: ["control", "card"],
      shadow: ["card", "overlay"],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
