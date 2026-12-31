import { LibraryBig, Menu, Plus } from 'lucide-react';

import {
  BookMessageIcon,
  MyShelfIcon,
  OfficialShelfIcon,
} from '@/shared/ui/BookMenuIcons';

import {
  OFFICIAL_USERNAME,
  PUBLIC_SHELF_LABEL,
} from '@/entities/profile/model/officialLibrary';

import type { LucideIcon } from 'lucide-react';
export type NavigationItem = { href: string; label: string; icon: LucideIcon };
export const discoverPath = '/books/discover';
export function navigation(
  member: boolean,
  username: string | null,
  mobile: boolean
): NavigationItem[] {
  const items: NavigationItem[] = [
    { href: '/blog', label: '책 이야기', icon: BookMessageIcon },
    { href: '/books/all', label: '전체 도서', icon: LibraryBig },
  ];
  if (mobile)
    items.push({
      href: member ? '/books/add' : '/login?redirect=%2Fbooks%2Fadd',
      label: '책 등록',
      icon: Plus,
    });
  if (member && username)
    items.push({ href: '/' + username, label: '내 서재', icon: MyShelfIcon });
  else
    items.push({
      href: '/' + OFFICIAL_USERNAME,
      label: PUBLIC_SHELF_LABEL,
      icon: OfficialShelfIcon,
    });
  return [...items, { href: discoverPath, label: '둘러보기', icon: Menu }];
}
export function activeNavigation(path: string, href: string) {
  if (href === discoverPath)
    return (
      path === discoverPath ||
      /^\/(book-calendar|book-bingo|sentence|taste-test|typing)(?:\/|$)/.test(
        path
      )
    );
  if (href === '/blog') return path === '/blog' || path.startsWith('/blog/');
  if (href === '/books/all')
    return path === href || path.startsWith('/books/info/');
  if (href === '/books/add') return path === href;
  return (
    path === href ||
    (href.split('/').length === 2 && path.startsWith(href + '/'))
  );
}
