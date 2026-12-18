import { X } from 'lucide-react';

export const RoomCloseButton = ({
  label,
  onClose,
}: {
  label: string;
  onClose: () => void;
}) => (
  <button
    type='button'
    onClick={onClose}
    aria-label={label}
    className='grid size-11 shrink-0 place-items-center self-start rounded-full text-text-strong hover:bg-sunken focus-visible:outline-2 focus-visible:outline-primary'
  >
    <X size={18} aria-hidden='true' />
  </button>
);
