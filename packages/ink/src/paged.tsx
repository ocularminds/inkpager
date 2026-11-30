import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { Button } from './button';
import { InkText } from './text';
import { metrics } from './theme';

/** Pagination state (pages, not scrolling: no ghosting on e-ink). */
export function usePaged<T>(items: T[], perPage: number) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(items.length / perPage));
  const cur = Math.min(page, pages - 1);
  return {
    slice: items.slice(cur * perPage, cur * perPage + perPage),
    page: cur,
    pages,
    next: () => setPage(Math.min(cur + 1, pages - 1)),
    prev: () => setPage(Math.max(cur - 1, 0)),
  };
}

export interface PagedListProps<T> {
  items: T[];
  perPage: number;
  keyOf: (item: T) => string;
  render: (item: T) => ReactNode;
  empty?: string;
}

/** Fixed-size page of rows with ◀ ▶ controls. Hardware keys call next/prev via modules/eink later. */
export function PagedList<T>({ items, perPage, keyOf, render, empty }: PagedListProps<T>) {
  const p = usePaged(items, perPage);
  return (
    <View style={{ gap: 2 }}>
      {p.slice.map((it) => <View key={keyOf(it)}>{render(it)}</View>)}
      {!items.length && empty ? <InkText>{empty}</InkText> : null}
      {p.pages > 1 && (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: metrics.gap }}>
          <Button small label="◀ PREV" onPress={p.prev} disabled={p.page === 0} />
          <InkText>{p.page + 1}/{p.pages}</InkText>
          <Button small label="NEXT ▶" onPress={p.next} disabled={p.page >= p.pages - 1} />
        </View>
      )}
    </View>
  );
}
