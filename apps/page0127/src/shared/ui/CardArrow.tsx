import { ArrowRight } from 'lucide-react';

export const CardArrow = () => (
  <span className='flex size-7 shrink-0 sm:size-8 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none'>
    <ArrowRight aria-hidden='true' className='size-4' />
  </span>
);
