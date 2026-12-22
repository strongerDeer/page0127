import { useId } from 'react';

import type { ScenePart } from '../config/sceneAssets';

// 귤나무 원화(453×868)의 열매 자리에 장식을 걸어 작은 화면에서도 색이 뭉치지 않게 한다.
const bulbs = [
  [128, 61], [187, 117], [105, 130], [166, 213], [65, 246], [122, 279],
  [208, 292], [287, 270], [345, 185], [405, 214], [403, 290], [322, 355],
  [243, 369], [162, 338], [86, 379], [140, 453], [222, 480], [316, 427],
];

export const KumquatOrnaments = ({ tree }: { tree: ScenePart }) => {
  const id = useId();
  const paint = (name: string) => `url(#${id}-${name})`;
  const red = paint('red');
  const gold = paint('gold');
  const ivory = paint('ivory');
  return (
    <g
      aria-hidden='true'
      data-kumquat-ornaments=''
      transform={`translate(${tree.x} ${tree.y}) scale(${tree.w / 453} ${tree.h / 868})`}
    >
      <defs>
        {[
          ['red', '#ff8b65', '#d41e13', '#760c0b'],
          ['gold', '#fff7ce', '#fac04c', '#b95c09'],
          ['ivory', '#fffef4', '#fff4d8', '#d6a575'],
        ].map(([name, light, color, shade]) => (
          <radialGradient key={name} id={`${id}-${name}`} cx='.34' cy='.26' r='.75'>
            <stop stopColor={light} />
            <stop offset='.47' stopColor={color} />
            <stop offset='1' stopColor={shade} />
          </radialGradient>
        ))}
        <radialGradient id={`${id}-light`}>
          <stop stopColor='#fffcec' />
          <stop offset='.28' stopColor='#ffda70' stopOpacity='.84' />
          <stop offset='1' stopColor='#ffb82c' stopOpacity='0' />
        </radialGradient>
      </defs>
      <path d='M176 38 Q92 65 174 110 T116 206 Q-17 255 123 280 T333 196 Q404 160 406 254 T276 365 Q61 300 94 390 T226 480 Q319 464 341 394'
        stroke='#dca142' strokeWidth='3' fill='none' />
      {bulbs.map(([x, y], index) => (
        <g
          key={x}
          className='gl-kumquat-bulb'
          style={{ animationDelay: `-${(index % 3) * 1.6}s` }}
          transform={`translate(${x} ${y})`}
        >
          <circle r='26' fill={paint('light')} />
          <circle r='5.5' fill='#fffce4' />
        </g>
      ))}
      <g transform='translate(180 44)' stroke='#bd660c' strokeLinejoin='round'>
        <path d='M0-42 11-13 42-12 18 9 26 40 0 21-26 40-18 9-42-12-11-13Z' fill={gold} strokeWidth='2' />
        <path d='M0 0 0-42 11-13ZM0 0 42-12 18 9ZM0 0 26 40 0 21ZM0 0-26 40-18 9ZM0 0-42-12-11-13Z' fill='#fff2ae' stroke='none' />
      </g>
      {([[138,165,red],[370,236,ivory],[170,427,gold],[224,412,red],[303,475,gold]] as const).map(([x,y,color]) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <path d='M0-56V-29' stroke='#f3c471' strokeWidth='2' />
          <rect x='-7' y='-35' width='14' height='13' rx='3' fill={gold} />
          <circle r='30' fill={color} stroke='#b96932' strokeWidth='1.6' />
          <circle cx='-11' cy='-14' r='5' fill='white' opacity='.73' />
          <path d='M0-14V14M-12-7 12 7M-12 7 12-7M-4-10 0-6 4-10M-4 10 0 6 4 10'
            stroke={color === ivory ? '#cc8d36' : '#fff1bc'} strokeWidth='2' fill='none' />
        </g>
      ))}
      {[[73,299,-12],[379,343,15]].map(([x,y,angle]) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(${angle})`} stroke='#821309' strokeWidth='2'>
          <path d='M-9 2-50 58-30 54-23 68 0 15 20 63 28 49 46 54 7 0Z' fill={red} />
          <path d='M0 0Q-55-51-46-6Q-49 21 0 7Q52 27 46-11Q46-47 0 0Z' fill={red} />
          <path d='M-41-5-4 3-40 4M40-9 5 3 40 2' fill='#800900' />
          <rect x='-11' y='-10' width='22' height='23' rx='7' fill={red} />
        </g>
      ))}
      {[[178,256,20],[297,366,19]].map(([x,y,angle]) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(${angle}) scale(1.13)`} strokeLinecap='round' fill='none'>
          <path d='M-18 9a19 19 0 0 1 38 0v65' stroke='#8a331b' strokeWidth='23' />
          <path d='M-18 9a19 19 0 0 1 38 0v65' stroke='#fff7df' strokeWidth='19' />
          <path d='M-18 9a19 19 0 0 1 38 0v65' stroke='#eb2017' strokeWidth='19' strokeLinecap='butt' strokeDasharray='13 11' />
          <path d='M-21 6a19 19 0 0 1 38 0v65' stroke='white' opacity='.48' strokeWidth='4' />
        </g>
      ))}
      <g transform='translate(244 220)' stroke='#9f5025' strokeWidth='1.5'>
        <path d='M0-75V-46' stroke='#ffcc69' strokeWidth='3' />
        <path d='M-19 12 Q-42 31-35 62 Q0 74 35 62 Q40 29 19 12Z' fill={red} />
        <path d='M-34 47H34' stroke='#472f20' strokeWidth='9' />
        <rect x='-8' y='41' width='16' height='12' fill={gold} />
        <circle r='27' fill='#ffcb9c' />
        <path d='M-27 1Q-25 46 0 39Q34 40 26 0Q0 17-27 1Z' fill={ivory} />
        <path d='M-29-15Q-18-64 26-41L39-20Q15-28 27-13Z' fill={red} />
        <rect x='-33' y='-21' width='66' height='15' rx='8' fill={ivory} />
        <circle cx='38' cy='-21' r='10' fill={ivory} />
        <circle cy='8' r='6' fill='#ed835e' />
        {[-1,1].map((s) => <circle key={s} cx={s*11} cy='0' r='3.4' fill='#412b18' />)}
      </g>
      <g transform='translate(94 423)' stroke='#91602e' strokeWidth='1.5'>
        <ellipse cy='36' rx='35' ry='34' fill={ivory} />
        <circle r='26' fill={ivory} />
        <path d='M-19-18-23-46 15-51 20-21Z' fill='#31291e' />
        <path d='M-32-16 32-23' stroke='#291e14' strokeWidth='10' />
        <path d='M-22-26 18-31' stroke='#d82c15' strokeWidth='7' />
        <path d='M-23 16Q0 25 23 14M11 20 21 50' stroke='#bf2515' strokeWidth='12' />
        <path d='M-3 1 20 6-3 10Z' fill='#f59612' />
        {[-1,1].map((s) => <circle key={s} cx={s*10} cy='-4' r='3.5' fill='#36271e' />)}
        <circle cy='35' r='4' fill='#45261e' /><circle cy='52' r='4' fill='#45261e' />
      </g>
    </g>
  );
};
