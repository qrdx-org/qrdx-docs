import { Children, isValidElement, type ComponentProps, type ReactNode } from 'react';

type Parent = { children?: ReactNode };

/** How much text there is under a node. */
function textLength(node: ReactNode): number {
  if (typeof node === 'string' || typeof node === 'number') return String(node).length;
  if (Array.isArray(node)) return node.reduce<number>((n, x) => n + textLength(x), 0);
  return isValidElement<Parent>(node) ? textLength(node.props.children) : 0;
}

/** How much text each column holds. */
function columnsOf(node: ReactNode, columns: number[] = []): number[] {
  Children.forEach(node, (x) => {
    if (!isValidElement<Parent>(x)) return;
    if (x.type !== 'tr') return void columnsOf(x.props.children, columns);
    Children.toArray(x.props.children)
      .filter((c) => isValidElement(c))
      .forEach((c, i) => (columns[i] = (columns[i] ?? 0) + textLength(c)));
  });
  return columns;
}

/** A table that scrolls sideways on its own, with room for the column that says the most (app/global.css). */
export function Table(props: ComponentProps<'table'>) {
  const columns = columnsOf(props.children);
  return (
    <div className="doc-table my-6 overflow-x-auto" data-wide={columns.length > 2 ? columns.indexOf(Math.max(...columns)) + 1 : undefined}>
      <table {...props} />
    </div>
  );
}
