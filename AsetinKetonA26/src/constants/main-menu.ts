import type { Href } from 'expo-router';
import type { SymbolViewProps } from 'expo-symbols';

export type MainMenuItem = {
  label: string;
  href: Href;
  icon: SymbolViewProps['name'];
  description: string;
};

/** The five destinations shown in the footer main menu. */
export const MAIN_MENU_ITEMS = [
  {
    label: 'Carte',
    href: '/carte',
    icon: { ios: 'map', android: 'map', web: 'map' },
    description: 'Explorez les lieux autour de vous et retrouvez vos adresses favorites.',
  },
  {
    label: "Fil d'actualité",
    href: '/fil-actualites',
    icon: { ios: 'newspaper', android: 'article', web: 'article' },
    description: 'Suivez les dernières nouvelles et les publications de votre communauté.',
  },
  {
    label: 'Calendrier',
    href: '/calendrier',
    icon: { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' },
    description: 'Consultez vos rendez-vous et organisez les événements à venir.',
  },
  {
    label: 'Notes',
    href: '/notes',
    icon: { ios: 'note.text', android: 'description', web: 'description' },
    description: 'Écrivez vos idées et retrouvez toutes vos notes au même endroit.',
  },
  {
    label: 'Profil',
    href: '/profil',
    icon: { ios: 'person', android: 'person', web: 'person' },
    description: 'Gérez vos informations personnelles et vos préférences.',
  },
] as const satisfies readonly MainMenuItem[];

export function getMenuItemByPath(pathname: string | object) {
  const path = typeof pathname === 'string' ? pathname : '';
  return MAIN_MENU_ITEMS.find((item) => item.href === path);
}
