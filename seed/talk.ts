/** デモユーザーの会話。at は何時間前か。 */
export type SeedConversation = {
  with: string[];
  title?: string;
  /** デモユーザーがまだ読んでいない末尾の件数 */
  unread?: number;
  lines: { by: string; at: number; text?: string; post?: string }[];
};

export const CONVERSATIONS: SeedConversation[] = [
  {
    with: ["yui_afterglow"],
    unread: 2,
    lines: [
      { by: "yui_afterglow", at: 43.6, text: "壁、聴きました。3回。" },
      {
        by: "aki_eleven",
        at: 43.4,
        text: "うれしいです。リバーブかけすぎでしたか?",
      },
      { by: "yui_afterglow", at: 43.3, text: "かけすぎという概念はありません" },
      { by: "aki_eleven", at: 43.2, text: "安心しました" },
      { by: "yui_afterglow", at: 1.2, post: "stage_yakochu" },
      {
        by: "yui_afterglow",
        at: 1.1,
        text: "1月10日の灯台、一緒に行きませんか? 名古屋まで車を出します",
      },
    ],
  },
  {
    with: ["nao_lowtune"],
    unread: 1,
    lines: [
      { by: "aki_eleven", at: 38.0, text: "スタジオ、来週の水曜はどうですか" },
      { by: "nao_lowtune", at: 37.5, text: "水曜いけます。8弦持っていきます" },
      { by: "aki_eleven", at: 37.4, text: "7弦しか持ってないです" },
      { by: "nao_lowtune", at: 37.3, text: "1本貸します" },
      {
        by: "nao_lowtune",
        at: 4.0,
        text: "弦、新品に替えておきました。5,400円でした(泣)",
      },
    ],
  },
  {
    with: ["kamisori_ryo", "yuzu_kawaii", "numetal_papa", "patch_sachiko"],
    title: "鉄鋼祭いくぞ",
    lines: [
      { by: "yuzu_kawaii", at: 44.0, text: "第1弾きた!!" },
      { by: "kamisori_ryo", at: 43.9, text: "うちも出ます。2日目の昼です" },
      {
        by: "numetal_papa",
        at: 43.0,
        text: "娘も行くと言っています。日陰情報を共有してください",
      },
      {
        by: "patch_sachiko",
        at: 42.5,
        text: "日傘は場内で使えないから、つばの広い帽子ね",
      },
      { by: "aki_eleven", at: 42.0, text: "テント、4人用が2張りあります" },
      { by: "yuzu_kawaii", at: 41.8, text: "勝った" },
    ],
  },
  {
    with: ["patch_sachiko"],
    lines: [
      {
        by: "aki_eleven",
        at: 79.0,
        text: "左胸に縫えました。夜光虫の骨です。少し曲がりました",
      },
      {
        by: "patch_sachiko",
        at: 78.0,
        text: "見えるわ、いい曲がり方。次は右肩がおすすめ",
      },
      { by: "aki_eleven", at: 77.5, text: "育てていきます" },
    ],
  },
  {
    with: ["doom_ramen"],
    lines: [
      {
        by: "aki_eleven",
        at: 200.0,
        text: "年明けに札幌へ行きます。営業日を教えてください",
      },
      {
        by: "doom_ramen",
        at: 199.0,
        text: "4日からやっています。閉店後にアンプを鳴らすので、遅めの時間がおすすめです",
      },
    ],
  },
];

export type SeedStory = {
  by: string;
  image: string;
  at: number;
  genre: string;
  text?: string;
};

export const STORIES: SeedStory[] = [
  {
    by: "aki_eleven",
    image: "picks",
    at: 5.0,
    genre: "thrash-metal",
    text: "また1枚なくなった。洗濯機の中だと思う",
  },
  {
    by: "yui_afterglow",
    image: "stage_b",
    at: 1.9,
    genre: "blackgaze",
    text: "転換中。静か",
  },
  {
    by: "yui_afterglow",
    image: "forest",
    at: 1.0,
    genre: "post-metal",
    text: "帰り道も霧",
  },
  {
    by: "kamisori_ryo",
    image: "stage_a",
    at: 2.4,
    genre: "crossover-thrash",
    text: "リハ終わり。床、すべります",
  },
  {
    by: "doom_ramen",
    image: "ramen",
    at: 3.2,
    genre: "doom-metal",
    text: "本日は売り切れました",
  },
  {
    by: "doom_ramen",
    image: "amp",
    at: 0.9,
    genre: "doom-metal",
    text: "閉店後です。全部11",
  },
  {
    by: "nao_lowtune",
    image: "guitar",
    at: 4.6,
    genre: "djent",
    text: "弦交換、5,400円",
  },
  {
    by: "gan_drums",
    image: "drums",
    at: 6.3,
    genre: "death-metal",
    text: "今日のサウンドチェックは1時間",
  },
  {
    by: "tama_and_fuzz",
    image: "cat",
    at: 7.7,
    genre: "stoner-metal",
    text: "どかない",
  },
  {
    by: "mizuki_scream",
    image: "mic",
    at: 8.8,
    genre: "metalcore",
    text: "まず水",
  },
  {
    by: "patch_sachiko",
    image: "tee",
    at: 10.4,
    genre: "drone-metal",
    text: "このTシャツ、背中に縫い込みます",
  },
  {
    by: "rinkai_tekkosai",
    image: "fest",
    at: 12.0,
    genre: "heavy-metal",
    text: "あと{tekkosai}日",
  },
  {
    by: "mori_no_oku",
    image: "ridge",
    at: 14.5,
    genre: "atmospheric-black-metal",
    text: "ここで昼ごはん",
  },
  { by: "komeko_k", image: "candles", at: 16.0, genre: "gothic-metal" },
  {
    by: "chikashitsu11",
    image: "neon",
    at: 18.0,
    genre: "heavy-metal",
    text: "18時開場です",
  },
  {
    by: "lea_nordlys",
    image: "stage_c",
    at: 20.5,
    genre: "folk-metal",
    text: "はじめての大阪!",
  },
];
