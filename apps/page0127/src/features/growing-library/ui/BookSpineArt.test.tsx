import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { BookArt } from './BookArt';
import { BookSpineArt } from './BookSpineArt';

describe('자라는 서재 책등', () => {
  it('제본 칸에 원본 한 장만 아래 가운데 맞추고 여백은 단색으로 둔다', () => {
    const html = renderToStaticMarkup(
      <svg>
        <BookSpineArt src='/spine.jpg' slot={{ x: 1, y: 2, w: 3, h: 28 }} onError={() => {}} />
      </svg>
    );
    expect(html.match(/<image /g)).toHaveLength(1);
    expect(html).toContain('preserveAspectRatio="xMidYMax meet"');
    expect(html).toContain('<rect x="1" y="2" width="3" height="28" fill="#f6f4ef"');
    expect(html).not.toContain('data-spine-edges');
  });
});

it('제목과 권 번호를 회전 없이 세로로 조판하고 어두운 표지에 밝은 글자를 쓴다',()=>{
 const book = {id:'b', title:'나루토 37', color:'#112233', kind:'spine' as const, w:20,h:188,art:null};
 const html=renderToStaticMarkup(<svg><BookArt sources={[]} slot={{book,x:1,y:2,w:3,h:30}}/></svg>);
 expect(html).toContain('Pretendard Variable');
 expect(html).toContain('>37</tspan>');
 expect(html).toContain('fill="#ffffff"');
 expect(html).not.toContain('rotate(');
});