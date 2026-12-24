import type { EqLevels } from "./eq";
import type { ReportReason } from "./moderation";
import type { RiffPart } from "./riffs";

/** 画面とAPIの両方で使う形。日時はすべて ISO 8601 の文字列。 */

export type Page<T> = { items: T[]; nextCursor: string | null };

export type UserRef = {
  id: string;
  username: string;
  name: string;
  image: string | null;
};

export type Viewer = UserRef & {
  role: "member" | "moderator";
  isPrivate: boolean;
};

export type MediaView = {
  id: string;
  kind: "image" | "video" | "audio";
  width: number | null;
  height: number | null;
  thumbhash: string | null;
  durationMs: number | null;
  alt: string;
};

export type BandRef = { id: string; slug: string; name: string };
export type BandWithGenres = BandRef & { genres: string[] };
export type GigRef = { id: string; title: string };

export type RiffLayer = {
  postId: string;
  mediaId: string;
  author: UserRef;
  part: RiffPart;
  bpm: number | null;
  tuning: string | null;
  durationMs: number;
  peaks: number[];
  /** いちばん下のリフの頭を 0 としたときの開始位置 */
  startMs: number;
};

export type RiffView = {
  /** 下から順に重なった層。最後がこの投稿自身。 */
  layers: RiffLayer[];
  /** この上に重ねられたリフの数 */
  stackedBy: number;
};

export type PostView = {
  id: string;
  kind: "media" | "riff";
  author: UserRef;
  genre: string;
  caption: string;
  track: { title: string; artist: string | null } | null;
  gig: GigRef | null;
  bands: BandRef[];
  media: MediaView[];
  riff: RiffView | null;
  horns: { total: number; people: number; mine: number };
  commentCount: number;
  commentsOff: boolean;
  saved: boolean;
  isMine: boolean;
  following: boolean;
  hidden: boolean;
  edited: boolean;
  createdAt: string;
  /** おすすめに出した理由 */
  reason: string | null;
};

export type CommentView = {
  id: string;
  postId: string;
  parentId: string | null;
  author: UserRef;
  body: string;
  createdAt: string;
  horns: number;
  horned: boolean;
  canDelete: boolean;
  isMine: boolean;
};

export type FollowState = "none" | "pending" | "accepted";

export type ProfileView = UserRef & {
  bio: string;
  location: string;
  isPrivate: boolean;
  isMe: boolean;
  isModerator: boolean;
  joinedAt: string;
  follow: FollowState;
  followsMe: boolean;
  blocked: boolean;
  /** 鍵アカウントで、まだ中を見られない */
  locked: boolean;
  counts: { posts: number; followers: number; following: number; gigs: number };
  genres: string[];
  bands: BandRef[];
  /** 自分との音の近さ。0〜11。自分自身なら null。 */
  closeness: number | null;
  sharedGenres: string[];
};

export type PersonView = UserRef & {
  bio: string;
  isMe: boolean;
  isPrivate: boolean;
  follow: FollowState;
  genres: string[];
  closeness: number | null;
};

export type HornPerson = UserRef & { level: number };

export type GigView = {
  id: string;
  title: string;
  venue: string;
  area: string;
  doorsAt: string | null;
  startsAt: string;
  price: string;
  about: string;
  poster: MediaView | null;
  bands: BandWithGenres[];
  going: number;
  interested: number;
  mine: "going" | "interested" | null;
  /** フォロー中で行く人 */
  friends: UserRef[];
  isPast: boolean;
  isMine: boolean;
};

export type StoryView = {
  id: string;
  media: MediaView;
  genre: string;
  caption: string;
  createdAt: string;
  seen: boolean;
  level: number;
  /** 自分のストーリーだけに入る */
  viewers: (UserRef & { level: number | null })[] | null;
};

export type StoryReel = {
  author: UserRef;
  stories: StoryView[];
  allSeen: boolean;
};

export type MessageView = {
  id: string;
  conversationId: string;
  sender: UserRef;
  body: string;
  media: MediaView | null;
  post: {
    id: string;
    genre: string;
    kind: "media" | "riff";
    author: UserRef;
    cover: MediaView | null;
  } | null;
  createdAt: string;
};

export type ConversationView = {
  id: string;
  title: string | null;
  isGroup: boolean;
  members: UserRef[];
  /** 自分以外の参加者 */
  others: UserRef[];
  last: {
    body: string;
    senderId: string;
    createdAt: string;
    kind: "text" | "media" | "post";
  } | null;
  unread: number;
};

export type NotificationView = {
  id: string;
  type:
    | "horns"
    | "comment"
    | "reply"
    | "mention"
    | "follow"
    | "follow_request"
    | "follow_accepted"
    | "layer";
  actor: UserRef;
  level: number | null;
  comment: string | null;
  post: {
    id: string;
    genre: string;
    kind: "media" | "riff";
    cover: MediaView | null;
  } | null;
  follow: FollowState;
  createdAt: string;
  unread: boolean;
};

export type UnreadCounts = { notifications: number; messages: number };

export type VestPatch = {
  id: string;
  kind: "band" | "genre" | "gig";
  refId: string;
  label: string;
  /** 書体の声を決めるジャンル */
  genre: string | null;
  shape: "strip" | "square" | "round" | "shield" | "back";
  color: number;
  x: number;
  y: number;
  rotation: number;
  scale: number;
  z: number;
};

export type PatchSource = Pick<
  VestPatch,
  "kind" | "refId" | "label" | "genre"
> & { href: string };

export type BandView = BandWithGenres & {
  isFictional: boolean;
  followers: number;
  following: boolean;
  postCount: number;
  gigs: GigView[];
};

export type GenreStats = {
  posts: number;
  people: number;
  following: boolean;
};

export type SearchResults = {
  people: PersonView[];
  genres: string[];
  bands: BandWithGenres[];
  tags: { tag: string; count: number }[];
};

export type ReportView = {
  id: string;
  targetType: "post" | "comment" | "user";
  targetId: string;
  reason: ReportReason;
  note: string;
  createdAt: string;
  reporter: UserRef;
  resolution: "hidden" | "dismissed" | null;
  target: {
    author: UserRef | null;
    text: string;
    href: string;
    cover: MediaView | null;
    genre: string | null;
  } | null;
};

export type FeedTab = "eq" | "following";
export type { EqLevels };

/** サーバーから届くリアルタイムの合図 */
export type AppEvent =
  | { type: "unread"; counts: UnreadCounts }
  | { type: "message"; message: MessageView };
