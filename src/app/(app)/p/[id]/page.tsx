import { and } from "drizzle-orm";
import type { Metadata } from "next";
import { Suspense } from "react";
import { FeedSkeleton } from "@/features/feed/home-feed";
import { PostDetail } from "@/features/posts/post-detail";
import { requireViewer } from "@/server/auth/viewer";
import { orNotFound } from "@/server/page";
import { listComments } from "@/server/services/comments";
import { getPost, layeredOn, listPosts } from "@/server/services/posts";
import { PageHeader } from "@/ui/page-header";

export const metadata: Metadata = { title: "投稿" };

export default function PostPage({ params }: PageProps<"/p/[id]">) {
  return (
    <div className="mx-auto max-w-[37.5rem]">
      <PageHeader title="投稿" back />
      <Suspense fallback={<FeedSkeleton />}>
        <Post params={params} />
      </Suspense>
    </div>
  );
}

async function Post({ params }: Pick<PageProps<"/p/[id]">, "params">) {
  const viewer = await requireViewer();
  const { id } = await params;
  const post = orNotFound(() => getPost(id, viewer));
  return (
    <PostDetail
      key={id}
      initial={post}
      comments={listComments(viewer, id)}
      stacked={
        post.kind === "riff" ? listPosts(viewer.id, and(layeredOn(id))) : null
      }
    />
  );
}
