import { customAlphabet } from "nanoid";

/** 読み間違えやすい文字を除いた12文字。URLにそのまま載る。 */
export const newId = customAlphabet("23456789abcdefghjkmnpqrstuvwxyz", 12);
