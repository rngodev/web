import { Breadcrumbs, DocsLayout } from "./layout";
import { Markdown } from "./markdown";

export type Breadcrumb = { href: string; text: string };

export function DocPage({
  section,
  active,
  content,
  breadcrumbs = [],
}: {
  section: string;
  active: string;
  content: string;
  // The pages above this one. The page's own title is added after them.
  breadcrumbs?: Breadcrumb[];
}) {
  const title = /^# (.+)$/m.exec(content)?.[1].replaceAll("`", "");
  return (
    <DocsLayout section={section} active={active}>
      {breadcrumbs.length > 0 && title && <Breadcrumbs trail={breadcrumbs} current={title} />}
      <Markdown>{content}</Markdown>
    </DocsLayout>
  );
}
