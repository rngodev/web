import type { PropsWithChildren } from "hono/jsx";
import { SiteHeader } from "../../components/site-header";

// ─── Typography components ────────────────────────────────────────────────────

export function H1({ children }: { children: any }) {
  return <h1 class="text-3xl font-medium tracking-tight mb-4">{children}</h1>;
}

function slugify(text: string) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-");
}

export function H2({ children }: { children: string }) {
  const id = slugify(children);
  return (
    <h2 id={id} class="group relative scroll-mt-20 text-xl font-medium tracking-tight mt-10 mb-3">
      <a
        href={`#${id}`}
        class="absolute -left-4 opacity-0 text-amber-700 dark:text-amber-400 transition-opacity group-hover:opacity-100"
        aria-hidden="true"
        tabindex={-1}
      >
        #
      </a>
      {children}
    </h2>
  );
}

export function H3({ children }: { children: any }) {
  return <h3 class="text-base font-medium tracking-tight mt-8 mb-2">{children}</h3>;
}

export function P({ children }: { children: any }) {
  return (
    <p class="text-sm leading-relaxed text-stone-900/70 dark:text-stone-200/70 mb-4">{children}</p>
  );
}

export function A({ href, children }: { href: string; children: any }) {
  return (
    <a href={href} class="text-amber-700 dark:text-amber-400 transition-opacity hover:opacity-80">
      {children}
    </a>
  );
}

export function CodeBlock({ children }: { children: string }) {
  return (
    <pre class="bg-stone-900 dark:bg-stone-800 text-stone-200 text-xs leading-relaxed p-5 overflow-x-auto mb-6 rounded-sm border border-stone-900/10 dark:border-stone-200/10">
      <code>{children}</code>
    </pre>
  );
}

const TREE_LINK = /\[([^\]]+)\]\(([^)]+)\)/g;
const TREE_GLYPHS = /([│├└─]+)/;

/** Plain tree text, with its box-drawing glyphs dimmed. */
function treeText(text: string) {
  return text
    .split(TREE_GLYPHS)
    .map((part, i) => (i % 2 === 1 ? <span class="text-stone-600">{part}</span> : part));
}

/**
 * A code block of plain text, such as a box-drawing tree, whose markdown links (`[text](href)`)
 * render as links, so the source still reads as plain text.
 */
export function TreeBlock({ children }: { children: string }) {
  const lines = children.split("\n").map((line, i) => {
    const parts: any[] = [];
    let last = 0;
    for (const match of line.matchAll(TREE_LINK)) {
      parts.push(treeText(line.slice(last, match.index)));
      parts.push(
        <a
          href={match[2]}
          class="text-amber-400 underline decoration-amber-400/30 underline-offset-2 transition-colors hover:decoration-amber-400"
        >
          {match[1]}
        </a>,
      );
      last = match.index + match[0].length;
    }
    parts.push(treeText(line.slice(last)));
    return (
      <span key={i}>
        {parts}
        {"\n"}
      </span>
    );
  });
  return (
    <pre class="bg-stone-900 dark:bg-stone-800 text-stone-200 text-xs leading-relaxed p-5 overflow-x-auto mb-6 rounded-sm border border-stone-900/10 dark:border-stone-200/10">
      <code>{lines}</code>
    </pre>
  );
}

export function InlineCode({ children }: { children: any }) {
  return (
    <code class="text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-stone-800 px-1.5 py-0.5 text-xs rounded-sm">
      {children}
    </code>
  );
}

export function Divider() {
  return <hr class="border-stone-900/10 dark:border-stone-200/10 my-8" />;
}

const LIST_BASE =
  "text-sm leading-relaxed text-stone-900/70 dark:text-stone-200/70 list-outside space-y-1";

export function UL({ children, nested }: { children: any; nested?: boolean }) {
  return (
    <ul class={`${LIST_BASE} ${nested ? "list-[circle] ml-5 mt-1" : "list-disc ml-4 mb-4"}`}>
      {children}
    </ul>
  );
}

export function OL({ children, nested }: { children: any; nested?: boolean }) {
  return (
    <ol
      class={`${LIST_BASE} ${nested ? "list-[lower-alpha] ml-5 mt-1" : "list-decimal ml-4 mb-4"}`}
    >
      {children}
    </ol>
  );
}

export function LI({ children }: { children: any }) {
  return <li class="leading-relaxed">{children}</li>;
}

export function DL({ children }: { children: any }) {
  return <dl class="text-sm leading-relaxed mb-4 space-y-3">{children}</dl>;
}

export function DT({ children }: { children: any }) {
  return <dt class="font-medium text-stone-900 dark:text-stone-200">{children}</dt>;
}

export function DD({ children }: { children: any }) {
  return <dd class="text-stone-900/70 dark:text-stone-200/70 ml-4">{children}</dd>;
}

export function Blockquote({ children }: { children: any }) {
  return (
    <blockquote class="border-l-2 border-amber-400 pl-4 text-sm leading-relaxed text-stone-900/70 dark:text-stone-200/70 mb-4 italic">
      {children}
    </blockquote>
  );
}

export function Badge({ kind }: { kind: "required" | "optional" }) {
  const classes =
    kind === "required"
      ? "text-xs bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 px-1.5 py-0.5 rounded-sm"
      : "text-xs bg-stone-100 text-stone-500 dark:bg-stone-800 dark:text-stone-400 px-1.5 py-0.5 rounded-sm";
  return <span class={classes}>{kind}</span>;
}

export function RequiredAttributeHeader({ children }: { children: string }) {
  return (
    <div class="mt-8 mb-2 flex items-center gap-2">
      <InlineCode>{children}</InlineCode>
      <Badge kind="required" />
    </div>
  );
}

export function OptionalAttributeHeader({ children }: { children: string }) {
  return (
    <div class="mt-8 mb-2 flex items-center gap-2">
      <InlineCode>{children}</InlineCode>
      <Badge kind="optional" />
    </div>
  );
}

// ─── Navigation helpers ───────────────────────────────────────────────────────

function SectionLink(props: { href: string; active: string; text: string }) {
  const isActive = props.active === props.text;
  return (
    <a
      href={props.href}
      aria-current={isActive ? "page" : undefined}
      class={`px-3 py-2.5 text-sm border-b-2 transition-colors ${
        isActive
          ? "border-stone-900 text-stone-900 dark:border-stone-200 dark:text-stone-200"
          : "border-transparent text-stone-900/65 dark:text-stone-200/65 hover:text-stone-900 dark:hover:text-stone-200"
      }`}
    >
      {props.text}
    </a>
  );
}

function SidebarGroup(props: PropsWithChildren<{ title?: string }>) {
  return (
    <div class="mb-6">
      {props.title && (
        <p class="text-xs uppercase tracking-widest mb-2 text-amber-700 dark:text-amber-500">
          {props.title}
        </p>
      )}
      <ul class="space-y-0.5">{props.children}</ul>
    </div>
  );
}

function SidebarLink(
  props: PropsWithChildren<{ href: string; active: string; text: string; id?: string }>,
) {
  const isActive = props.active === (props.id ?? props.text);
  return (
    <li>
      <a
        href={props.href}
        aria-current={isActive ? "page" : undefined}
        class={`block px-2 py-1.5 text-sm rounded-sm transition-colors ${
          isActive
            ? "text-stone-900 dark:text-stone-200 bg-stone-900/5 dark:bg-stone-200/10"
            : "text-stone-900/65 dark:text-stone-200/65 hover:text-stone-900 dark:hover:text-stone-200 hover:bg-stone-900/5 dark:hover:bg-stone-200/5"
        }`}
      >
        {props.text}
      </a>
      {props.children && (
        <ul class="ml-3 mt-0.5 space-y-0.5 border-l border-amber-600/60 pl-1">{props.children}</ul>
      )}
    </li>
  );
}

// ─── Section-specific sidebar content ────────────────────────────────────────

function PlatformSidebar({ active }: { active: string }) {
  return (
    <>
      <SidebarGroup>
        <SidebarLink href="/docs" active={active} text="Overview" />
        <SidebarLink href="/docs/quick-start" active={active} text="Quick Start" />
        <SidebarLink href="/docs/concepts" active={active} text="Concepts" />
      </SidebarGroup>
      <SidebarGroup title="Guides">
        <SidebarLink
          href="/docs/guides/initialize-your-project"
          active={active}
          text="Initialize Your Project"
        />
        <SidebarLink href="/docs/guides/write-the-spec" active={active} text="Write The Spec" />
      </SidebarGroup>
      <SidebarGroup title="Reference">
        <SidebarLink href="/docs/spec" active={active} text="Spec" />
        <SidebarLink href="/docs/cli" active={active} text="CLI" />
        <SidebarLink href="/docs/reference/expressions" active={active} text="Expressions" />
        <SidebarLink href="/docs/reference/log" active={active} text="Log" />
      </SidebarGroup>
    </>
  );
}

function SpecSidebar({ active }: { active: string }) {
  return (
    <>
      <SidebarGroup>
        <SidebarLink href="/docs/spec" active={active} text="Overview" />
        <SidebarLink href="/docs/spec/scenario" active={active} text="Scenario" />
      </SidebarGroup>
      <SidebarGroup title="Simulation">
        <SidebarLink href="/docs/spec/effect" active={active} text="Effect" />
        <SidebarLink href="/docs/spec/prototype" active={active} text="Prototype" />
        <SidebarLink href="/docs/spec/generator" active={active} text="Generator">
          <SidebarLink href="/docs/spec/generator/array" active={active} text="array" />
          <SidebarLink href="/docs/spec/generator/constant" active={active} text="constant" />
          <SidebarLink href="/docs/spec/generator/context" active={active} text="context" />
          <SidebarLink href="/docs/spec/generator/function" active={active} text="function" />
          <SidebarLink href="/docs/spec/generator/number" active={active} text="number" />
          <SidebarLink href="/docs/spec/generator/object" active={active} text="object" />
          <SidebarLink href="/docs/spec/generator/reference" active={active} text="reference" />
          <SidebarLink href="/docs/spec/generator/select" active={active} text="select" />
          <SidebarLink href="/docs/spec/generator/string" active={active} text="string" />
        </SidebarLink>
      </SidebarGroup>
      <SidebarGroup title="Proxy">
        <SidebarLink href="/docs/spec/channel" active={active} text="Channel" />
        <SidebarLink href="/docs/spec/transport" active={active} text="Transport">
          <SidebarLink
            href="/docs/spec/transport/exec"
            active={active}
            text="exec"
            id="transport/exec"
          />
          <SidebarLink
            href="/docs/spec/transport/stream"
            active={active}
            text="stream"
            id="transport/stream"
          />
          <SidebarLink
            href="/docs/spec/transport/batch"
            active={active}
            text="batch"
            id="transport/batch"
          />
        </SidebarLink>
        <SidebarLink href="/docs/spec/format" active={active} text="Format">
          <SidebarLink href="/docs/spec/format/csv" active={active} text="csv" id="format/csv" />
          <SidebarLink href="/docs/spec/format/sql" active={active} text="sql" id="format/sql" />
          <SidebarLink
            href="/docs/spec/format/template"
            active={active}
            text="template"
            id="format/template"
          />
        </SidebarLink>
        <SidebarLink href="/docs/spec/hook" active={active} text="Hook">
          <SidebarLink
            href="/docs/spec/hook/command"
            active={active}
            text="command"
            id="hook/command"
          />
          <SidebarLink
            href="/docs/spec/hook/service"
            active={active}
            text="service"
            id="hook/service"
          />
          <SidebarLink href="/docs/spec/hook/wait" active={active} text="wait" id="hook/wait" />
        </SidebarLink>
      </SidebarGroup>
      <SidebarGroup title="Audit">
        <SidebarLink href="/docs/spec/signal" active={active} text="Signal">
          <SidebarLink href="/docs/spec/signal/sql" active={active} text="sql" id="signal/sql" />
        </SidebarLink>
      </SidebarGroup>
    </>
  );
}

function CliSidebar({ active }: { active: string }) {
  return (
    <>
      <SidebarGroup>
        <SidebarLink href="/docs/cli" active={active} text="Overview" />
      </SidebarGroup>
      <SidebarGroup title="Commands">
        <SidebarLink href="/docs/cli/init" active={active} text="init" />
        <SidebarLink href="/docs/cli/eval" active={active} text="eval" />
        <SidebarLink href="/docs/cli/skills/install" active={active} text="skills install" />
      </SidebarGroup>
    </>
  );
}

function SidebarContent({ section, active }: { section: string; active: string }) {
  if (section === "Spec") return <SpecSidebar active={active} />;
  if (section === "CLI") return <CliSidebar active={active} />;
  return <PlatformSidebar active={active} />;
}

// ─── Layout ───────────────────────────────────────────────────────────────────

type DocsLayoutProps = PropsWithChildren<{
  section: string;
  active: string;
}>;

export function DocsLayout(props: DocsLayoutProps) {
  return (
    <div class="min-h-dvh font-mono bg-white text-stone-900 dark:bg-stone-900 dark:text-stone-200">
      {/* Header */}
      <div class="sticky top-0 z-10 bg-white dark:bg-stone-900">
        <SiteHeader active="docs">
          <SidebarContent section={props.section} active={props.active} />
        </SiteHeader>

        {/* Section nav row */}
        <div class="border-b border-stone-900/5 bg-stone-50 dark:border-stone-200/5 dark:bg-stone-800/50">
          <nav
            class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex items-center gap-x-1 -mb-px overflow-x-auto"
            aria-label="Docs sections"
          >
            <SectionLink href="/docs" active={props.section} text="Platform" />
            <SectionLink href="/docs/spec" active={props.section} text="Spec" />
            <SectionLink href="/docs/cli" active={props.section} text="CLI" />
          </nav>
        </div>
      </div>

      {/* Body */}
      <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex gap-x-12 py-10">
        {/* Sidebar */}
        <aside class="hidden lg:block w-48 shrink-0">
          <nav aria-label="Sidebar">
            <SidebarContent section={props.section} active={props.active} />
          </nav>
        </aside>

        {/* Main content */}
        <main id="main" class="flex-1 min-w-0 max-w-2xl">
          {props.children}
        </main>
      </div>
    </div>
  );
}
