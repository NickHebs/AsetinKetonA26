export type Coordinate = {
  latitude: number;
  longitude: number;
};

export const LOCATION_CATEGORIES = [
  'cafeteria',
  'etude',
  'sport',
  'association',
  'evenement',
  'service',
  'autre',
] as const;

export type LocationCategory = (typeof LOCATION_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<LocationCategory, string> = {
  cafeteria: 'Cafétéria',
  etude: 'Étude',
  sport: 'Sport',
  association: 'Association',
  evenement: 'Événement',
  service: 'Service',
  autre: 'Autre',
};

export const CATEGORY_COLORS: Record<LocationCategory, string> = {
  cafeteria: '#B45309',
  etude: '#1D4ED8',
  sport: '#15803D',
  association: '#7E22CE',
  evenement: '#BE123C',
  service: '#0F766E',
  autre: '#475569',
};

export function asCategory(value: string | null | undefined): LocationCategory {
  return value && (LOCATION_CATEGORIES as readonly string[]).includes(value)
    ? (value as LocationCategory)
    : 'autre';
}

export type OrganizationInfo = {
  name: string;
  logo_url?: string | null;
};

export type OpeningHours = Record<string, string>;

export type Location = {
  id: string;
  organization_id: string | null;
  name: string;
  description: string | null;
  category: string;
  latitude: number;
  longitude: number;
  building: string | null;
  opening_hours: OpeningHours | null;
  image_url: string | null;
  is_active: boolean;
  created_at: string;
  organizations: OrganizationInfo | null;
};

export type LocationEvent = {
  id: string;
  title: string;
  description: string | null;
  starts_at: string;
  ends_at: string | null;
};

export type ProfileRole = 'user' | 'page_manager' | 'admin';

export type Profile = {
  id: string;
  role: ProfileRole | null;
  organization_id: string | null;
};

export function canAddLocations(profile: Profile | null | undefined): boolean {
  if (!profile) return false;
  return (
    profile.role === 'admin' ||
    (profile.role === 'page_manager' && profile.organization_id !== null)
  );
}

export function canManageLocation(
  profile: Profile | null | undefined,
  location: Location
): boolean {
  if (!profile) return false;
  if (profile.role === 'admin') return true;
  return (
    profile.role === 'page_manager' &&
    profile.organization_id !== null &&
    location.organization_id === profile.organization_id
  );
}

export const OPENING_DAYS = [
  { key: 'lun', label: 'Lundi' },
  { key: 'mar', label: 'Mardi' },
  { key: 'mer', label: 'Mercredi' },
  { key: 'jeu', label: 'Jeudi' },
  { key: 'ven', label: 'Vendredi' },
  { key: 'sam', label: 'Samedi' },
  { key: 'dim', label: 'Dimanche' },
] as const;

export type LocationFormValues = {
  name: string;
  description: string | null;
  building: string | null;
  category: LocationCategory;
  latitude: number;
  longitude: number;
  imageUrl: string | null;
  openingHours: OpeningHours | null;
};

export const CAMPUS_CENTER: Coordinate = {
  latitude: 46.7795,
  longitude: -71.275,
};

export const CAMPUS_DELTA = 0.014;
