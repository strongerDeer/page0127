import Image from 'next/image';

import { type DemoSpine, demoSpineSrc } from '../model/demoBooks';

/** 홈 독서 궁합 예시에 쓰는 책등은 높이 320px로 맞춰 저장한다. */
export const ShelfSpine = ({
  spine: [name, width],
  className,
}: {
  spine: DemoSpine;
  className: string;
}) => (
  <span className={`h-full shrink-0 ${className}`}>
    <Image
      src={demoSpineSrc(name)}
      alt=''
      width={width}
      height={320}
      unoptimized
      className='h-full w-auto rounded-[2px] object-contain'
    />
  </span>
);
