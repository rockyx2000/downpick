import {
  type BrowserContext,
  type BrowserContextOptions,
  test as base,
  expect,
  type Page,
} from "@playwright/test";

export type Person = {
  context: BrowserContext;
  page: Page;
  username: string;
  name: string;
};
type Join = (
  options?: { genres?: string[]; name?: string } & BrowserContextOptions,
) => Promise<Person>;
type Fixtures = {
  /** 登録したての人を1人連れてくる。人ごとにブラウザの部屋を分ける */
  join: Join;
  /** デモの住人としてログインする */
  demo: (username: string) => Promise<Person>;
};

const origin = "http://localhost:3222";
const DEMO_PASSWORD = "e2e-only-password";

/** ログインの回数制限は接続元ごとに数える。別の場所にいる別の人として扱わせる。 */
const from = () => ({
  origin,
  "x-forwarded-for": `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 250)).join(".")}`,
});

/** 画面のエラーは、操作が通っていても見逃さない。 */
function watch(page: Page, problems: string[]) {
  page.on("pageerror", (error) => problems.push(`例外: ${error.message}`));
  page.on("console", (message) => {
    // 404などの応答そのものは、テストの中で確かめている
    if (message.type() !== "error") return;
    if (message.text().startsWith("Failed to load resource")) return;
    problems.push(message.text().slice(0, 400));
  });
}

export const test = base.extend<Fixtures & { problems: string[] }>({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright は第1引数の分割代入を必須にしている
  problems: async ({}, use) => {
    const problems: string[] = [];
    await use(problems);
    expect(problems, "画面にエラーが出ていない").toEqual([]);
  },
  join: async ({ browser, problems }, use) => {
    const contexts: BrowserContext[] = [];
    await use(
      async ({
        genres = ["thrash-metal"],
        name = "新入り",
        ...options
      } = {}) => {
        const context = await browser.newContext(options);
        contexts.push(context);
        const username = `t_${Math.random().toString(36).slice(2, 12)}`;
        const signUp = await context.request.post("/api/auth/sign-up/email", {
          headers: from(),
          data: {
            name,
            username,
            email: `${username}@test.invalid`,
            password: "correct-horse",
          },
        });
        expect(signUp.ok(), await signUp.text()).toBe(true);
        const chosen = await context.request.put("/api/me/genres", {
          headers: { origin },
          data: { genres },
        });
        expect(chosen.ok(), await chosen.text()).toBe(true);
        const page = await context.newPage();
        watch(page, problems);
        return { context, page, username, name };
      },
    );
    await Promise.all(contexts.map((c) => c.close()));
  },
  demo: async ({ browser, problems }, use) => {
    const contexts: BrowserContext[] = [];
    await use(async (username) => {
      const context = await browser.newContext();
      contexts.push(context);
      const signIn = await context.request.post("/api/auth/sign-in/username", {
        headers: from(),
        data: { username, password: DEMO_PASSWORD },
      });
      expect(signIn.ok(), await signIn.text()).toBe(true);
      const page = await context.newPage();
      watch(page, problems);
      return { context, page, username, name: username };
    });
    await Promise.all(contexts.map((c) => c.close()));
  },
});

export { expect };

/** 画面を通さずに写真の投稿を作る。 */
export async function postPhoto(
  person: Person,
  input: { genre?: string; caption?: string } = {},
): Promise<string> {
  const upload = await person.context.request.post("/api/uploads", {
    headers: { origin },
    multipart: {
      file: { name: "a.png", mimeType: "image/png", buffer: PIXEL },
    },
  });
  expect(upload.ok(), await upload.text()).toBe(true);
  const { id } = await upload.json();
  const post = await person.context.request.post("/api/posts", {
    headers: { origin },
    data: {
      genre: input.genre ?? "thrash-metal",
      caption: input.caption ?? "",
      media: [{ id, alt: "" }],
      riff: null,
      trackTitle: "",
      trackArtist: "",
      bandIds: [],
      gigId: null,
      commentsOff: false,
    },
  });
  expect(post.ok(), await post.text()).toBe(true);
  return (await post.json()).id;
}

/** 1×1 の PNG */
export const PIXEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);
