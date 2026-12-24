import type { Metadata } from "next";
import { Suspense } from "react";
import { GridSkeleton, PostGrid } from "@/features/posts/post-grid";
import { requireViewer } from "@/server/auth/viewer";
import { byTag, listPosts } from "@/server/services/posts";
import { Empty } from "@/ui/empty";
import { PageHeader } from "@/ui/page-header";

export const metadata: Metadata = { title: "タグ" };

export default function TagPage({ params }: PageProps<"/tags/[tag]">) {
  return (
    <div className="mx-auto max-w-4xl">
      <Suspense fallback={<GridSkeleton />}>
        <Tag params={params} />
      </Suspense>
    </div>
  );
}

async function Tag({ params }: Pick<PageProps<"/tags/[tag]">, "params">) {
  const viewer = await requireViewer();
  const tag = decodeURIComponent((await params).tag)
    .normalize("NFKC")
    .toLowerCase();
  return (
    <>
      <PageHeader title={`#${tag}`} back />
      <PostGrid
        key={tag}
        source={{ type: "list", filter: { tag } }}
        first={listPosts(viewer.id, byTag(tag))}
        empty={
          <Empty title="まだ投稿がありません">
            本文に #{tag} と書いて投稿すると、ここに並びます。
          </Empty>
        }
      />
    </>
  );
}
