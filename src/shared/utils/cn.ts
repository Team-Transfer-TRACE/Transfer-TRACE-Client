import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge, validators } from "tailwind-merge";

// 토큰을 이름이 아닌 접두사로 등록해, globals.css에 토큰을 추가해도 이 파일은 수정하지 않는다.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      radius: [validators.isAnyNonArbitrary],
    },
    classGroups: {
      "font-size": [{ typo: [validators.isAny] }],
      shadow: [{ shadow: [{ elevation: [validators.isAny] }] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
