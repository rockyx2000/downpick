import { describe, expect, test } from "vitest";
import { ATLAS, atlas, family, labelPx } from "@/domain/atlas";

describe("系統図", () => {
  test("同じ行の名前は重ならない", () => {
    const rows = Map.groupBy(atlas.nodes, (n) => n.y);
    for (const row of rows.values()) {
      const sorted = [...row].sort((a, b) => a.x - b.x);
      for (const [i, node] of sorted.entries()) {
        const next = sorted[i + 1];
        if (!next) continue;
        const end = node.x + ATLAS.labelOffset + labelPx(node.genre);
        expect(end, `${node.genre.name} と ${next.genre.name}`).toBeLessThan(
          next.x,
        );
      }
    }
  });

  test("どの名前も自分の系統の帯と、図の幅の中に収まる", () => {
    for (const node of atlas.nodes) {
      const lane = atlas.lanes.find((l) => l.rank === node.rank);
      if (!lane) throw new Error(node.genre.slug);
      expect(lane.family.slug).toBe(node.genre.family);
      expect(node.y).toBeGreaterThan(lane.y);
      expect(node.y).toBeLessThan(lane.y + lane.height);
      expect(
        node.x + ATLAS.labelOffset + labelPx(node.genre),
      ).toBeLessThanOrEqual(atlas.width);
    }
  });

  test("線はすべての親子を結ぶ", () => {
    const links = atlas.nodes.flatMap((n) => n.genre.parents);
    expect(atlas.edges).toHaveLength(links.length);
  });

  test("光るのは先祖と直接の子だけ", () => {
    const lit = family("djent");
    expect(lit).toContain("heavy-metal");
    expect(lit).toContain("progressive-metal");
    expect(lit).toContain("thall");
    expect(lit).not.toContain("black-metal");
  });
});
