/** 通報理由。「ジャンルが嫌い」は理由にならない。(ADR 0021) */
export const REPORT_REASONS = [
  {
    key: "not_metal",
    label: "メタルと無関係",
    hint: "メタルにまったく関係のない投稿や宣伝。好みに合わないジャンルは対象外です。",
  },
  {
    key: "wrong_genre",
    label: "ジャンルが違う",
    hint: "つけられたジャンルが明らかに別のもの。投稿は消さず、直してもらいます。",
  },
  {
    key: "hate",
    label: "差別や憎悪をあおる",
    hint: "人種、国籍、性別、性的指向、宗教、障害などを理由にした攻撃や賛美。",
  },
  {
    key: "harassment",
    label: "嫌がらせ",
    hint: "特定の人への執拗な攻撃、脅し、個人情報の公開。",
  },
  {
    key: "violence",
    label: "現実の暴力や自傷",
    hint: "作り物のゴア表現ではなく、現実の被害や自傷をあおるもの。",
  },
  {
    key: "spam",
    label: "スパム",
    hint: "同じ内容の連投、詐欺、不正なリンク。",
  },
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number]["key"];
export const reportReasonLabel = (key: string): string =>
  REPORT_REASONS.find((r) => r.key === key)?.label ?? key;
