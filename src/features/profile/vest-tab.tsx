"use client";

import { useState } from "react";
import type { PatchSource, VestPatch } from "@/domain/types";
import { Button } from "@/ui/button";
import { Empty } from "@/ui/empty";
import { Vest } from "./vest";
import { VestEditor } from "./vest-editor";

export function VestTab({
  patches,
  sources,
  name,
}: {
  patches: VestPatch[];
  /** 自分のGジャンのときだけ入る */
  sources: PatchSource[] | null;
  name: string;
}) {
  const [sewing, setSewing] = useState(false);
  if (sewing && sources) {
    return (
      <VestEditor
        initial={patches}
        sources={sources}
        onDone={() => setSewing(false)}
      />
    );
  }
  if (patches.length === 0 && !sources) {
    return (
      <Empty title="まだ無地のGジャンです">
        {name}さんがパッチを縫うと、ここで見られます。
      </Empty>
    );
  }
  return (
    <div className="px-4 sm:px-0">
      <Vest patches={patches} />
      {sources && (
        <div className="mt-5 text-center">
          <Button variant="outline" onClick={() => setSewing(true)}>
            {patches.length > 0 ? "縫い直す" : "1枚目を縫う"}
          </Button>
        </div>
      )}
    </div>
  );
}
