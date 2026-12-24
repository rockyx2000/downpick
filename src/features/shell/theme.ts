import { BRAND } from "@/lib/brand";

export type Theme = "system" | "light" | "dark";
export const THEME_KEY = `${BRAND.storagePrefix}.theme`;

/** 保存した配色を、最初の描画より前に <html> へ書く。保存がなければ端末の設定に従う。 */
export const themeScript = `try{var t=localStorage.getItem(${JSON.stringify(THEME_KEY)});if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;
