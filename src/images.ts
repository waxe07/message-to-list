import hannah from '../assets/hannah.webp';
import room from '../assets/room.webp';

export const IMAGES: Record<string, string> = { hannah, room };
/** Height of a photo in the history, the width is always 300. */
export const HEIGHTS: Record<string, number> = { room: 290 };

export function avatar(id: string, size: number) {
  const node = document.createElement('div');
  node.className = 'avatar';
  node.style.cssText = `width:${size}px;height:${size}px;background-image:url(${IMAGES[id]})`;
  return node;
}
