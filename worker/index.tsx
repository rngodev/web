import { Hono, type Context } from "hono";
import Layout from "./layout";
import { describeMarkdown } from "./components/seo";
import Home from "./views/home";
import NotFound from "./views/not-found";
import Blog from "./views/blog";
import { DocPage, type Breadcrumb } from "./views/docs/page";
import { generatorTypeMarkdown, GeneratorTypePage } from "./views/docs/spec/effect/generator/page";
import { PostPage } from "./views/blog/page";
import { posts } from "./views/blog/posts";

import normalizeNormalizedDbsPost from "./views/blog/posts/release-notes/normalize-normalized-dbs.md?raw";
import auditTrailPost from "./views/blog/posts/release-notes/audit-trail.md?raw";
import mergeAheadPost from "./views/blog/posts/release-notes/merge-ahead.md?raw";
import channelHooksPost from "./views/blog/posts/release-notes/channel-hooks.md?raw";
import batchChannelPost from "./views/blog/posts/release-notes/batch-channel.md?raw";
import stabilizingPost from "./views/blog/posts/release-notes/stabilizing.md?raw";
import prototypesAndScenariosPost from "./views/blog/posts/release-notes/prototypes-and-scenarios.md?raw";
import breakStuffPost from "./views/blog/posts/release-notes/break-stuff.md?raw";
import channelingPost from "./views/blog/posts/release-notes/channeling.md?raw";
import lessSlowPost from "./views/blog/posts/release-notes/less-slow.md?raw";
import proxyAndAudit from "./views/blog/posts/release-notes/proxies-and-audits.md?raw";
import logJamPost from "./views/blog/posts/release-notes/log-jam.md?raw";
import rngoInitPost from "./views/blog/posts/release-notes/rngo-init.md?raw";
import customSchemaTypesPost from "./views/blog/posts/release-notes/custom-schema-types.md?raw";
import agentSkillsPost from "./views/blog/posts/release-notes/agent-skills.md?raw";
import invariantsPost from "./views/blog/posts/release-notes/invariants.md?raw";
import goodbyeSystemsHelloChannelsPost from "./views/blog/posts/release-notes/goodbye-systems-hello-channels.md?raw";
import rngoSkill from "./views/blog/posts/release-notes/rngo-skill.md?raw";
import aBetterRunLog from "./views/blog/posts/release-notes/a-better-run-log.md?raw";
import threeTwoOneTakeoffPost from "./views/blog/posts/takeoff/3-2-1-takeoff.md?raw";

import platformOverview from "./views/docs/platform/overview.md?raw";
import format from "./views/docs/spec/channel/format.md?raw";
import formatSql from "./views/docs/spec/channel/format/sql.md?raw";
import formatCsv from "./views/docs/spec/channel/format/csv.md?raw";
import formatTemplate from "./views/docs/spec/channel/format/template.md?raw";
import transportExec from "./views/docs/spec/channel/transport/exec.md?raw";
import transportStream from "./views/docs/spec/channel/transport/stream.md?raw";
import transportBatch from "./views/docs/spec/channel/transport/batch.md?raw";
import signalSql from "./views/docs/spec/signal/sql.md?raw";
import schemaOverview from "./views/docs/spec/overview.md?raw";
import cliOverview from "./views/docs/cli/overview.md?raw";
import quickStart from "./views/docs/platform/quick-start.md?raw";
import initializeYourProject from "./views/docs/platform/guides/initialize-your-project.md?raw";
import writeTheSpec from "./views/docs/platform/guides/write-the-spec.md?raw";
import channel from "./views/docs/spec/channel.md?raw";
import hook from "./views/docs/spec/channel/hook.md?raw";
import run from "./views/docs/spec/channel/hook/run.md?raw";
import runCommand from "./views/docs/spec/channel/hook/run/command.md?raw";
import runService from "./views/docs/spec/channel/hook/run/service.md?raw";
import runWait from "./views/docs/spec/channel/hook/run/wait.md?raw";
import customGenerator from "./views/docs/spec/custom-generator.md?raw";
import transport from "./views/docs/spec/channel/transport.md?raw";
import effect from "./views/docs/spec/effect.md?raw";
import signal from "./views/docs/spec/signal.md?raw";
import prototype from "./views/docs/spec/prototype.md?raw";
import scenario from "./views/docs/spec/scenario.md?raw";
import generator from "./views/docs/spec/effect/generator.md?raw";
import concepts from "./views/docs/platform/concepts.md?raw";
import log from "./views/docs/platform/reference/log.md?raw";
import expressions from "./views/docs/platform/reference/expressions.md?raw";
import cliDiff from "./views/docs/cli/diff.md?raw";
import cliAuditExport from "./views/docs/cli/audit/export.md?raw";
import cliEval from "./views/docs/cli/eval.md?raw";
import cliInit from "./views/docs/cli/init.md?raw";
import cliSkillsInstall from "./views/docs/cli/skills/install.md?raw";

const app = new Hono<{ Bindings: Env }>();

app.use(Layout);

// Security headers. The CSP is production-only because the Vite dev server injects inline
// scripts and a websocket for HMR.
// rngo.dev is the only host search engines should index. Every other host serving this Worker
// (branch and PR previews on workers.dev, the dev server) is a copy of it.
const isProduction = (c: Context) => new URL(c.req.url).hostname === "rngo.dev";

app.use(async (c, next) => {
  await next();
  if (!isProduction(c)) {
    c.header("X-Robots-Tag", "noindex");
  }
  c.header("X-Content-Type-Options", "nosniff");
  c.header("Referrer-Policy", "strict-origin-when-cross-origin");
  c.header("X-Frame-Options", "DENY");
  c.header("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (import.meta.env.PROD) {
    // static.cloudflareinsights.com / cloudflareinsights.com: Cloudflare Web Analytics beacon,
    // which Cloudflare injects into HTML responses automatically.
    c.header(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self' https://static.cloudflareinsights.com; connect-src 'self' https://cloudflareinsights.com; img-src 'self' data:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
    );
  }
});

app.notFound((c) => {
  c.status(404);
  return c.render(<NotFound />, {
    seo: {
      title: "Page not found · rngo",
      description: "That page doesn't exist or has moved.",
      noindex: true,
    },
  });
});

const escapeXml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

app.get("/feed.xml", (c) => {
  const origin = new URL(c.req.url).origin;
  const entries = posts
    .map((post) => {
      const url = `${origin}/blog/${post.type}/${post.slug}`;
      return `  <entry>
    <title>${escapeXml(post.title)}</title>
    <link href="${url}"/>
    <id>${url}</id>
    <updated>${post.date}T00:00:00Z</updated>
    <summary>${escapeXml(post.excerpt)}</summary>
  </entry>`;
    })
    .join("\n");
  return c.body(
    `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>rngo blog</title>
  <link href="${origin}/feed.xml" rel="self"/>
  <link href="${origin}/blog"/>
  <id>${origin}/blog</id>
  <updated>${posts[0].date}T00:00:00Z</updated>
${entries}
</feed>
`,
    200,
    { "Content-Type": "application/atom+xml; charset=utf-8" },
  );
});

app.get("/robots.txt", (c) =>
  c.text(
    isProduction(c)
      ? `User-agent: *\nAllow: /\n\nSitemap: ${new URL(c.req.url).origin}/sitemap.xml\n`
      : "User-agent: *\nDisallow: /\n",
  ),
);

app.get("/", (c) =>
  c.render(<Home />, {
    seo: {
      jsonLd: { "@type": "WebSite", name: "rngo", url: new URL(c.req.url).origin },
      title: "rngo · Learn what your code does",
      description:
        "rngo is a dynamic code analyzer that simulates usage, records everything and surfaces patterns.",
    },
  }),
);
app.get("/blog", (c) =>
  c.render(<Blog />, {
    seo: { title: "Blog · rngo", description: "Release notes and news from the rngo team." },
  }),
);

// Registers both the rendered HTML route and its raw-markdown ({path}.md) counterpart,
// so adding a new blog post only means adding one entry here and to posts.ts.
const blogMarkdown: Record<string, string> = {
  "3-2-1-takeoff": threeTwoOneTakeoffPost,
  "normalize-normalized-dbs": normalizeNormalizedDbsPost,
  "audit-trail": auditTrailPost,
  "merge-ahead": mergeAheadPost,
  "channel-hooks": channelHooksPost,
  "batch-channel": batchChannelPost,
  stabilizing: stabilizingPost,
  "prototypes-and-scenarios": prototypesAndScenariosPost,
  "break-stuff": breakStuffPost,
  channeling: channelingPost,
  "less-slow": lessSlowPost,
  "proxies-and-audits": proxyAndAudit,
  "log-jam": logJamPost,
  "rngo-init": rngoInitPost,
  "custom-schema-types": customSchemaTypesPost,
  "agent-skills": agentSkillsPost,
  invariants: invariantsPost,
  "goodbye-systems-hello-channels": goodbyeSystemsHelloChannelsPost,
  "rngo-skill": rngoSkill,
  "a-better-run-log": aBetterRunLog,
};

for (const post of posts) {
  const content = blogMarkdown[post.slug];
  app.get(`/blog/${post.type}/${post.slug}`, (c) =>
    c.render(<PostPage meta={post} content={content} />, {
      seo: {
        title: `${post.title} · rngo blog`,
        description: post.excerpt,
        type: "article",
        jsonLd: {
          "@type": "BlogPosting",
          headline: post.title,
          description: post.excerpt,
          datePublished: post.date,
          url: new URL(c.req.url).href,
          publisher: { "@type": "Organization", name: "rngo" },
        },
      },
    }),
  );
}

function serveBlogMarkdown(c: Context) {
  if (!c.req.path.endsWith(".md")) return c.notFound();
  const path = c.req.path.slice(0, -".md".length);
  const post = posts.find((p) => `/blog/${p.type}/${p.slug}` === path);
  if (!post) return c.notFound();
  return c.text(blogMarkdown[post.slug], 200, { "Content-Type": "text/markdown; charset=utf-8" });
}

// Old "release-friday" URLs (including .md) permanently redirect to "release-notes".
app.get("/blog/release-friday/*", (c) =>
  c.redirect(c.req.path.replace("/blog/release-friday/", "/blog/release-notes/"), 301),
);

app.get("/blog/*", serveBlogMarkdown);

// Registers both the rendered HTML route and its raw-markdown ({path}.md) counterpart,
// so adding a new docs page only means adding one call here.
const docsMarkdown: Record<string, string> = {};
function docsSeo(url: URL, section: string, active: string, content: string) {
  return {
    jsonLd: {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Docs", item: `${url.origin}/docs` },
        { "@type": "ListItem", position: 2, name: section },
        { "@type": "ListItem", position: 3, name: active, item: url.href },
      ],
    },
    title: `${active} · ${section} · rngo docs`,
    description: describeMarkdown(content) || "rngo documentation",
  };
}
// The pages above a docs page, from the section down, e.g. Spec › Channel for
// "/docs/spec/channel/transport". A prefix with no page of its own is left out.
function docsBreadcrumbs(path: string): Breadcrumb[] {
  const parts = path.split("/").slice(2, -1);
  return parts.flatMap((_, i) => {
    const href = `/docs/${parts.slice(0, i + 1).join("/")}`;
    const content = docsMarkdown[href];
    const title = content && /^# (.+)$/m.exec(content)?.[1].replaceAll("`", "");
    return title ? [{ href, text: title }] : [];
  });
}
function docsPage(path: string, section: string, active: string, content: string) {
  docsMarkdown[path] = content;
  app.get(path, (c) =>
    c.render(
      <DocPage
        section={section}
        active={active}
        content={content}
        breadcrumbs={docsBreadcrumbs(path)}
      />,
      {
        seo: docsSeo(new URL(c.req.url), section, active, content),
      },
    ),
  );
}

docsPage("/docs", "Platform", "Overview", platformOverview);
docsPage("/docs/quick-start", "Platform", "Quick Start", quickStart);
docsPage(
  "/docs/guides/initialize-your-project",
  "Platform",
  "Initialize Your Project",
  initializeYourProject,
);
docsPage("/docs/guides/write-the-spec", "Platform", "Write The Spec", writeTheSpec);
docsPage("/docs/concepts", "Platform", "Concepts", concepts);
docsPage("/docs/reference/log", "Platform", "Log", log);
docsPage("/docs/reference/expressions", "Platform", "Expressions", expressions);
docsPage("/docs/spec/channel", "Spec", "Channel", channel);
docsPage("/docs/spec/channel/hook", "Spec", "Hook", hook);
docsPage("/docs/spec/channel/hook/run", "Spec", "Run", run);
docsPage("/docs/spec/channel/hook/run/command", "Spec", "run/command", runCommand);
docsPage("/docs/spec/channel/hook/run/service", "Spec", "run/service", runService);
docsPage("/docs/spec/channel/hook/run/wait", "Spec", "run/wait", runWait);
docsPage("/docs/spec/custom-generator", "Spec", "Custom Generator", customGenerator);
docsPage("/docs/spec/effect", "Spec", "Effect", effect);
docsPage("/docs/spec/prototype", "Spec", "Prototype", prototype);
docsPage("/docs/spec/signal", "Spec", "Signal", signal);
docsPage("/docs/spec/scenario", "Spec", "Scenario", scenario);
docsPage("/docs/spec/effect/generator", "Spec", "Generator", generator);
docsPage("/docs/spec", "Spec", "Overview", schemaOverview);
docsPage("/docs/spec/channel/transport", "Spec", "Transport", transport);
docsPage("/docs/spec/channel/format", "Spec", "Format", format);
docsPage("/docs/spec/channel/format/csv", "Spec", "format/csv", formatCsv);
docsPage("/docs/spec/channel/format/sql", "Spec", "format/sql", formatSql);
docsPage("/docs/spec/channel/format/template", "Spec", "format/template", formatTemplate);
docsPage("/docs/spec/channel/transport/exec", "Spec", "transport/exec", transportExec);
docsPage("/docs/spec/channel/transport/stream", "Spec", "transport/stream", transportStream);
docsPage("/docs/spec/channel/transport/batch", "Spec", "transport/batch", transportBatch);
docsPage("/docs/spec/signal/sql", "Spec", "signal/sql", signalSql);
docsPage("/docs/cli", "CLI", "Overview", cliOverview);
docsPage("/docs/cli/init", "CLI", "init", cliInit);
docsPage("/docs/cli/eval", "CLI", "eval", cliEval);
docsPage("/docs/cli/diff", "CLI", "diff", cliDiff);
docsPage("/docs/cli/audit/export", "CLI", "audit export", cliAuditExport);
docsPage("/docs/cli/skills/install", "CLI", "skills install", cliSkillsInstall);

// Generator types are auto-discovered from worker/views/docs/spec/effect/generator/*.md,
// so a new generator type file needs no changes here.
for (const [name, content] of Object.entries(generatorTypeMarkdown)) {
  docsMarkdown[`/docs/spec/effect/generator/${name}`] = content;
  app.get(`/docs/spec/effect/generator/${name}`, (c) =>
    c.render(<GeneratorTypePage name={name} breadcrumbs={docsBreadcrumbs(c.req.path)} />, {
      seo: docsSeo(new URL(c.req.url), "Spec", name, content),
    }),
  );
}

// Old URLs (including .md) permanently redirect to their pages under "/docs/spec".
const movedDocs: Record<string, string> = {
  "/docs/cli/run": "/docs/cli/eval",
  "/docs/schema": "/docs/spec",
  "/docs/spec/schema": "/docs/spec/effect/generator",
  "/docs/components": "/docs/spec",
  "/docs/concepts/effect": "/docs/spec/effect",
  "/docs/concepts/channel": "/docs/spec/channel",
  "/docs/concepts/signal": "/docs/spec/signal",
  "/docs/concepts/schema": "/docs/spec/effect/generator",
  "/docs/concepts/expressions": "/docs/reference/expressions",
  "/docs/spec/expressions": "/docs/reference/expressions",
  "/docs/spec/transport": "/docs/spec/channel/transport",
  "/docs/spec/format": "/docs/spec/channel/format",
  "/docs/spec/generator": "/docs/spec/effect/generator",
  // Channel types became transport types.
  "/docs/spec/channel/exec": "/docs/spec/channel/transport/exec",
  "/docs/spec/channel/stream": "/docs/spec/channel/transport/stream",
  "/docs/spec/channel/batch": "/docs/spec/channel/transport/batch",
  "/docs/concepts/spec": "/docs/spec",
  "/docs/concepts/log": "/docs/reference/log",
  "/docs/concepts/simulation": "/docs/concepts#simulation",
  "/docs/concepts/proxy": "/docs/concepts#proxy",
  "/docs/concepts/audit": "/docs/concepts#audit",
};
for (const [from, to] of Object.entries(movedDocs)) {
  app.get(from, (c) => c.redirect(to, 301));
  app.get(`${from}.md`, (c) => c.redirect(`${to.split("#")[0]}.md`, 301));
}

// Old component URLs (including .md) permanently redirect under "/docs/spec", e.g.
// "/docs/schema/primitive/array", "/docs/schema/array" and "/docs/spec/schema/array" all go to
// "/docs/spec/effect/generator/array".
const movedSections: Record<string, string> = {
  "/docs/schema/": "/docs/spec/effect/generator/",
  "/docs/spec/schema/": "/docs/spec/effect/generator/",
  "/docs/format/": "/docs/spec/channel/format/",
  "/docs/target/": "/docs/spec/channel/transport/",
  "/docs/spec/target/": "/docs/spec/channel/transport/",
  "/docs/spec/transport/": "/docs/spec/channel/transport/",
  "/docs/spec/format/": "/docs/spec/channel/format/",
  "/docs/spec/generator/": "/docs/spec/effect/generator/",
  "/docs/signal/": "/docs/spec/signal/",
};
for (const [from, to] of Object.entries(movedSections)) {
  app.get(`${from}*`, (c) =>
    c.redirect(c.req.path.replace(from, to).replace("/primitive/", "/"), 301),
  );
}

function serveDocsMarkdown(c: Context) {
  if (!c.req.path.endsWith(".md")) return c.notFound();
  const content = docsMarkdown[c.req.path.slice(0, -".md".length)];
  if (content === undefined) return c.notFound();
  return c.text(content, 200, { "Content-Type": "text/markdown; charset=utf-8" });
}

app.get("/sitemap.xml", (c) => {
  const origin = new URL(c.req.url).origin;
  const urls: { path: string; lastmod?: string }[] = [
    { path: "/" },
    { path: "/blog" },
    ...posts.map((p) => ({ path: `/blog/${p.type}/${p.slug}`, lastmod: p.date })),
    ...Object.keys(docsMarkdown).map((path) => ({ path })),
  ];
  const body = urls
    .map(
      ({ path, lastmod }) =>
        `  <url><loc>${origin}${path}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}</url>`,
    )
    .join("\n");
  return c.body(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`,
    200,
    { "Content-Type": "application/xml; charset=utf-8" },
  );
});

app.get("/docs.md", serveDocsMarkdown);
app.get("/docs/*", serveDocsMarkdown);

export default app;
