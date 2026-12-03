import type {SidebarsConfig} from '@docusaurus/plugin-content-docs';

const sidebars: SidebarsConfig = {
  codeReferenceSidebar: [
    packageCategory('core-service', 'core-service'),
    packageCategory('Frontend', 'frontend'),
  ],
};

export default sidebars;

// TypeDoc writes each package's sidebar next to its pages. It's read with `require` because it
// exists only after TypeDoc runs, so `tsc` mustn't look for it.
function packageCategory(label: string, dir: 'core-service' | 'frontend') {
  const items: TypeDocSidebarItem[] = require(`./code-reference/${dir}/typedoc-sidebar.cjs`);

  return {
    type: 'category' as const,
    label,
    key: dir,
    link: {type: 'doc' as const, id: `${dir}/index`},
    items: items.map((item) => withUniqueKey(item, dir)),
  };
}

// Docusaurus makes each item's translation key from its label, and TypeDoc's labels repeat
// ("Functions", "meta"…), so each item gets a key of its own: a page its id, a category its path.
function withUniqueKey(item: TypeDocSidebarItem, parentKey: string): TypeDocSidebarItem & {key: string} {
  if (item.type === 'doc') {
    return {...item, key: item.id};
  }

  const key = `${parentKey}/${item.label}`;
  return {...item, key, items: item.items.map((child) => withUniqueKey(child, key))};
}

type TypeDocSidebarItem =
  | {type: 'doc'; id: string; label: string}
  | {
      type: 'category';
      label: string;
      items: TypeDocSidebarItem[];
      link?: {type: 'doc'; id: string};
    };
