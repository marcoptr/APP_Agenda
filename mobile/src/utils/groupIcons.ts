import { API_BASE_URL } from '../config/api';

const GROUP_ICON_FILENAME = /^[a-f0-9]{32}\.(?:png|jpg)$/;

export function getGroupIconUri(icon: string | null): string | null {
  if (!icon || !GROUP_ICON_FILENAME.test(icon)) return null;
  return `${API_BASE_URL}/uploads/${encodeURIComponent(icon)}`;
}
