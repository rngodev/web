import type { PropsWithChildren } from "hono/jsx";
import { SiteHeader } from "../../components/site-header";
import { posts, type PostMeta, type PostType, type Release } from "./posts";

export function formatDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

const postTypeLabels: Record<PostType, string> = {
  "release-notes": "Release Notes",
  takeoff: "Takeoff",
};

const postTypeStyles: Record<PostType, string> = {
  "release-notes": "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  takeoff: "bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-400",
};

export function PostTypeBadge({ type }: { type: PostType }) {
  return (
    <span class={`text-xs px-1.5 py-0.5 rounded-sm ${postTypeStyles[type]}`}>
      {postTypeLabels[type]}
    </span>
  );
}

export function ReleaseTag({ release, link = false }: { release: Release; link?: boolean }) {
  const tagClass =
    "text-xs px-1.5 py-0.5 rounded-sm bg-stone-900/5 text-stone-900/60 dark:bg-stone-200/10 dark:text-stone-200/60";
  if (!link) {
    return (
      <span class={tagClass}>
        {release.repo} {release.version}
      </span>
    );
  }
  return (
    <a
      href={`https://github.com/rngodev/${release.repo}/releases/tag/${release.version}`}
      class={`${tagClass} transition-colors hover:text-stone-900 dark:hover:text-stone-200`}
    >
      {release.repo} {release.version} ↗
    </a>
  );
}

function RecentPosts({ current }: { current?: string }) {
  return (
    <div class="mb-6">
      <p class="text-xs uppercase tracking-widest mb-2 text-amber-700 dark:text-amber-500">
        Recent Posts
      </p>
      <ul class="space-y-0.5">
        {posts.slice(0, 5).map((post) => (
          <li>
            <a
              href={`/blog/${post.type}/${post.slug}`}
              aria-current={current === post.slug ? "page" : undefined}
              class={`block px-2 py-1.5 text-sm rounded-sm transition-colors ${
                current === post.slug
                  ? "text-stone-900 dark:text-stone-200 bg-stone-900/5 dark:bg-stone-200/10"
                  : "text-stone-900/65 dark:text-stone-200/65 hover:text-stone-900 dark:hover:text-stone-200 hover:bg-stone-900/5 dark:hover:bg-stone-200/5"
              }`}
            >
              {post.title}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function BlogLayout({ children, currentSlug }: PropsWithChildren<{ currentSlug?: string }>) {
  return (
    <div class="min-h-dvh font-mono bg-white text-stone-900 dark:bg-stone-900 dark:text-stone-200">
      <SiteHeader active="blog">
        <RecentPosts current={currentSlug} />
      </SiteHeader>

      <main id="main">{children}</main>

      {/* Footer */}
      <footer class="border-t border-stone-900/10 dark:border-stone-200/10 mt-10">
        <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 flex items-center justify-between">
          <p class="text-xs text-stone-900/65 dark:text-stone-200/65">© 2026 rngo</p>
          <nav class="flex items-center gap-x-6 text-xs text-stone-900/65 dark:text-stone-200/65">
            <a
              href="/docs"
              class="transition-colors hover:text-stone-900/90 dark:hover:text-stone-200/90"
            >
              docs
            </a>
            <a
              href="/blog"
              class="transition-colors hover:text-stone-900/90 dark:hover:text-stone-200/90"
            >
              blog
            </a>
            <a
              href="https://github.com/rngodev"
              class="transition-colors hover:text-stone-900/90 dark:hover:text-stone-200/90"
            >
              github
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}

export function PostLayout({ meta, children }: PropsWithChildren<{ meta: PostMeta }>) {
  return (
    <BlogLayout currentSlug={meta.slug}>
      <article class="mx-auto max-w-2xl px-4 sm:px-6 lg:px-8 py-10">
        <a
          href="/blog"
          class="inline-block text-sm text-stone-900/65 transition-colors hover:text-stone-900 dark:text-stone-200/65 dark:hover:text-stone-200 mb-8"
        >
          ← Blog
        </a>

        <div class="mb-10">
          <div class="flex items-center gap-x-3 mb-4">
            <PostTypeBadge type={meta.type} />
            <time datetime={meta.date} class="text-xs text-stone-900/65 dark:text-stone-200/65">
              {formatDate(meta.date)}
            </time>
          </div>
          <h1 class="text-3xl sm:text-4xl font-medium tracking-tight text-balance mb-4">
            {meta.title}
          </h1>
          <div class="flex flex-wrap items-center gap-2">
            {meta.releases.map((release) => (
              <ReleaseTag release={release} link />
            ))}
          </div>
        </div>

        {children}
      </article>
    </BlogLayout>
  );
}
