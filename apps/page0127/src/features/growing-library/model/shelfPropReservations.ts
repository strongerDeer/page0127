import {
  BOOK_TOPIC_ASSETS,
  PLASTER_CASTS,
  ROOM_SIGNATURE_PROPS,
  sceneAssets,
  SHELF_TASTE_ART,
  TASTE_GLOBE,
} from '../config/sceneAssets';
import { SHELF_UNIT, type ShelfPropReservation } from './shelfLayout';
import { isShelfTaste, type ShelfTasteId, type TasteId } from './tasteProps';

import type { RoomPersonality } from './roomPersonality';

export const SHELF_SIGNATURES: Partial<
  Record<RoomPersonality, (typeof ROOM_SIGNATURE_PROPS)[keyof typeof ROOM_SIGNATURE_PROPS]>
> = {
  'how-world': ROOM_SIGNATURE_PROPS.gears,
  history: ROOM_SIGNATURE_PROPS.photoAlbum,
  'one-field': ROOM_SIGNATURE_PROPS.magnifier,
};

const vase = sceneAssets.props.find(({ id }) => id === 'vase')!;

export const shelfTasteHeight = (id: ShelfTasteId) =>
  id === 'plaster-bust' ? PLASTER_CASTS.height :
  id === 'candle' || id === 'flowers' ? 29 : id === 'brushes' ? 27 : 23;

export const shelfPropReservations = (
  tastes: TasteId[],
  personality: RoomPersonality | undefined,
  showVase: boolean
) => {
  const reservations: ShelfPropReservation[] = [];
  const add = (id: string, height: number, aspect: number) => {
    reservations.push({ id, height, width: height * aspect });
  };

  const signature = personality && SHELF_SIGNATURES[personality];
  if (signature) add(signature.id, signature.h, signature.w / signature.h);
  if (showVase) add(vase.id, vase.h, vase.w / vase.h);
  for (const id of tastes) {
    if (isShelfTaste(id)) {
      add(id, shelfTasteHeight(id), SHELF_TASTE_ART[id].aspect);
    } else if (id === 'science-globe') {
      add(id, TASTE_GLOBE.heightMm * SHELF_UNIT, TASTE_GLOBE.aspect);
    } else if (id === 'travel-postcards' || id === 'plants-pot') {
      const { size, aspect } = BOOK_TOPIC_ASSETS[id];
      add(id, size, aspect);
    }
  }
  return reservations;
};

export const earnedShelfProps = (tastes: readonly { id: TasteId; earnedBookId?: string }[]) =>
  tastes.flatMap(({ id, earnedBookId }) =>
    shelfPropReservations([id], undefined, false).map((item) => ({ ...item, earnedBookId }))
  );
