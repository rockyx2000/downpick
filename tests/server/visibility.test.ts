import { describe, expect, test } from "vitest";
import { addComment, listComments } from "@/server/services/comments";
import {
  createGig,
  getGig,
  gigPeople,
  setAttendance,
} from "@/server/services/gigs";
import { listNotifications } from "@/server/services/notifications";
import {
  byAuthor,
  getPost,
  listPosts,
  listSaved,
  setHorns,
  setSaved,
} from "@/server/services/posts";
import {
  createReport,
  listReports,
  resolveReport,
  restorePost,
} from "@/server/services/reports";
import { searchEverything, searchPosts } from "@/server/services/search";
import {
  answerFollowRequest,
  follow,
  getProfile,
  listFollows,
  setBlocked,
  updateProfile,
} from "@/server/services/users";
import { ids, person, photo } from "./helpers";

const { createBand } = await import("@/server/services/bands");

describe("鍵アカウント", () => {
  test("承認されるまで投稿もフォロワーも見えず、承認されると見える", () => {
    const owner = person({ isPrivate: true });
    const fan = person();
    const post = photo(owner);

    expect(() => getPost(post.id, fan)).toThrow("見つかりません");
    expect(listPosts(fan.id, byAuthor(owner.id)).items).toEqual([]);
    expect(getProfile(fan, owner.username).locked).toBe(true);
    expect(() => listFollows(fan, owner.username, "followers")).toThrow();

    expect(follow(fan, owner.username)).toBe("pending");
    expect(() => getPost(post.id, fan)).toThrow("見つかりません");

    answerFollowRequest(owner, fan.username, true);
    expect(getPost(post.id, fan).id).toBe(post.id);
    expect(getProfile(fan, owner.username).locked).toBe(false);
    expect(listNotifications(fan.id).items[0].type).toBe("follow_accepted");
  });

  test("断られた申請は消え、もう一度申請できる", () => {
    const owner = person({ isPrivate: true });
    const fan = person();
    follow(fan, owner.username);
    answerFollowRequest(owner, fan.username, false);
    expect(getProfile(fan, owner.username).follow).toBe("none");
    expect(() => answerFollowRequest(owner, fan.username, true)).toThrow();
    expect(follow(fan, owner.username)).toBe("pending");
  });

  test("鍵を外すと、待っていた申請はすべて承認になる", async () => {
    const owner = person({ isPrivate: true });
    const fan = person();
    const post = photo(owner);
    follow(fan, owner.username);
    await updateProfile(owner, {
      name: owner.name,
      bio: "",
      location: "",
      isPrivate: false,
    });
    expect(getProfile(fan, owner.username).follow).toBe("accepted");
    expect(getPost(post.id, fan).id).toBe(post.id);
  });

  test("検索にも、どのライブに行くかも、承認前の相手には出ない", () => {
    const owner = person({ isPrivate: true });
    const stranger = person();
    photo(owner, { caption: "合言葉は赤錆の蝶番" });
    expect(searchPosts(stranger, "赤錆の蝶番").items).toEqual([]);

    const band = createBand(owner, { name: "Hinge Rust", genres: ["slam"] });
    const gig = createGig(stranger, {
      title: "蝶番",
      venue: "倉庫",
      area: "東京",
      doorsAt: null,
      startsAt: new Date(Date.now() + 86_400_000).toISOString(),
      price: "",
      about: "",
      posterId: null,
      bandIds: [band.id],
    });
    setAttendance(owner, gig.id, "going");
    expect(gigPeople(stranger, gig.id)).toEqual([]);
    expect(getGig(stranger, gig.id).going).toBe(1);
    expect(ids(gigPeople(owner, gig.id))).toEqual([owner.id]);
  });
});

describe("ブロック", () => {
  test("互いに投稿、コメント、検索、プロフィールから消える", () => {
    const a = person();
    const b = person();
    const c = person();
    follow(a, b.username);
    follow(b, a.username);
    const post = photo(a);
    const common = photo(c);
    addComment(b, common.id, { body: "首がもげた", parentId: null });
    setSaved(b, post.id, true);

    setBlocked(a, b.username, true);

    expect(() => getPost(post.id, b)).toThrow("見つかりません");
    expect(listSaved(b.id).items).toEqual([]);
    expect(listComments(a, common.id)).toEqual([]);
    expect(getPost(common.id, a).commentCount).toBe(0);
    expect(listComments(c, common.id)).toHaveLength(1);
    expect(searchEverything(b, a.username).people).toEqual([]);
    expect(() => getProfile(b, a.username)).toThrow("見つかりません");
    // した側には、解除できるようにページが残る
    expect(getProfile(a, b.username).blocked).toBe(true);
  });

  test("フォローは両方向とも切れ、解除しても戻らない", () => {
    const a = person();
    const b = person();
    follow(a, b.username);
    follow(b, a.username);
    setBlocked(a, b.username, true);
    expect(() => follow(a, b.username)).toThrow("ブロック中");
    setBlocked(a, b.username, false);
    expect(getProfile(a, b.username).follow).toBe("none");
    expect(getProfile(b, a.username).follow).toBe("none");
  });

  test("ブロックした相手からの通知は、過去の分も出ない", () => {
    const a = person();
    const b = person();
    setHorns(b, photo(a).id, 11);
    expect(listNotifications(a.id).items).toHaveLength(1);
    setBlocked(a, b.username, true);
    expect(listNotifications(a.id).items).toEqual([]);
  });
});

describe("通報と非表示", () => {
  test("非表示にすると本人にだけ残り、元に戻せる", () => {
    const author = person();
    const reader = person();
    const moderator = person({ role: "moderator" });
    const post = photo(author);
    createReport(reader, {
      targetType: "post",
      targetId: post.id,
      reason: "not_metal",
      note: "これは宣伝です",
    });
    const report = listReports(moderator, "open").find(
      (r) => r.targetId === post.id,
    );
    if (!report) throw new Error("通報が一覧にない");

    resolveReport(moderator, report.id, "hidden");
    expect(() => getPost(post.id, reader)).toThrow("見つかりません");
    expect(getPost(post.id, author).hidden).toBe(true);
    expect(getPost(post.id, moderator).hidden).toBe(true);

    restorePost(moderator, post.id);
    expect(getPost(post.id, reader).hidden).toBe(false);
  });

  test("同じ対象は一人一度まで。自分の投稿は通報できない", () => {
    const author = person();
    const reader = person();
    const target = {
      targetType: "post" as const,
      targetId: photo(author).id,
      reason: "spam" as const,
      note: "",
    };
    createReport(reader, target);
    expect(() => createReport(reader, target)).toThrow("すでに通報");
    expect(() => createReport(author, target)).toThrow("自分は");
  });

  test("一覧を見られるのも、片づけられるのも運営だけ", () => {
    const member = person();
    expect(() => listReports(member, "open")).toThrow();
    expect(() => resolveReport(member, "abcdefgh", "hidden")).toThrow();
    expect(() => restorePost(member, "abcdefgh")).toThrow();
  });

  test("運営でも、通報のない鍵アカウントの投稿は開けない", () => {
    const owner = person({ isPrivate: true });
    const friend = person();
    const moderator = person({ role: "moderator" });
    const post = photo(owner);
    follow(friend, owner.username);
    answerFollowRequest(owner, friend.username, true);

    expect(() => getPost(post.id, moderator)).toThrow("見つかりません");
    const comment = addComment(friend, post.id, {
      body: "ひどい言葉",
      parentId: null,
    });
    createReport(owner, {
      targetType: "comment",
      targetId: comment.id,
      reason: "harassment",
      note: "",
    });
    expect(getPost(post.id, moderator).id).toBe(post.id);
  });
});
