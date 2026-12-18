import { cookies } from "next/headers";
import { parseLang, type Lang } from "./i18n";

export const LANG_COOKIE = "bw_lang";

export async function getLang(): Promise<Lang> {
  return parseLang((await cookies()).get(LANG_COOKIE)?.value);
}
