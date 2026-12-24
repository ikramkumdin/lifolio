import { useEffect, useState } from "react";

// Tiny hash router: #/ , #/wish , #/item/abc , #/new/hobby …
export function useRoute(): string[] {
  const read = () => (location.hash.replace(/^#\/?/, "") || "home").split("/");
  const [r, setR] = useState(read);
  useEffect(() => {
    const on = () => {
      setR(read());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return r;
}

export const go = (path: string) => {
  location.hash = "#/" + path.replace(/^\//, "");
};
