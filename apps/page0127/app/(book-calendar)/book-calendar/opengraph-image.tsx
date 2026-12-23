import { renderOg } from '@/shared/lib/og/render';
import {
  OBJECT_TOP,
  STAGE_CENTER,
  StageCard,
  StageCrop,
  StageSlogan,
} from '@/shared/lib/og/StageCard';
import { OG_COLORS, OG_SIZE } from '@/shared/lib/og/theme';

export const alt = '책 달력 | page0127.';
export const size = OG_SIZE;
export const contentType = 'image/png';

const WIDTH = 414;
const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];
const WEEKS = [0, 1, 2, 3];
const EVENT_DAYS = [3, 9, 15];
const FEATURED_DAY = 20;

const Calendar = () => (
  <div
    style={{
      display: 'flex',
      flexDirection: 'column',
      position: 'absolute',
      top: OBJECT_TOP,
      left: STAGE_CENTER - WIDTH / 2,
      width: WIDTH,
      height: 320,
      borderRadius: 18,
      background: OG_COLORS.paper,
      overflow: 'hidden',
    }}
  >
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        width: '100%',
        height: 57,
        padding: '0 26px',
        background: '#e6ecf5',
      }}
    >
      <div
        style={{
          width: 135,
          height: 18,
          borderRadius: 9,
          background: '#c9d6ea',
        }}
      />
      <div
        style={{
          width: 68,
          height: 18,
          borderRadius: 9,
          background: '#d6e6fd',
        }}
      />
    </div>
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        padding: '16px 26px',
      }}
    >
      {WEEKS.map((week) => (
        <div key={week} style={{ display: 'flex', gap: 8 }}>
          {WEEKDAYS.map((day) => {
            const date = week * WEEKDAYS.length + day;
            const featured = date === FEATURED_DAY;
            const hasEvent = EVENT_DAYS.includes(date);
            return (
              <div
                key={day}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 44,
                  height: 35,
                  borderRadius: 7,
                  background: featured
                    ? OG_COLORS.accentDeep
                    : hasEvent
                      ? '#d6e6fd'
                      : '#f0f4fa',
                }}
              >
                {featured ? (
                  <div
                    style={{
                      width: 11,
                      height: 11,
                      borderRadius: 6,
                      background: OG_COLORS.mint,
                    }}
                  />
                ) : (
                  hasEvent && (
                    <div
                      style={{
                        width: 18,
                        height: 6,
                        borderRadius: 3,
                        background: OG_COLORS.brand,
                      }}
                    />
                  )
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  </div>
);

const WeekendTab = () => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      position: 'absolute',
      left: STAGE_CENTER + 118,
      top: OBJECT_TOP - 22,
      width: 126,
      height: 110,
      borderRadius: 20,
      background: OG_COLORS.mint,
      color: OG_COLORS.ink,
      boxShadow: '0 10px 18px rgba(20, 41, 78, 0.2)',
      fontSize: 52,
      fontWeight: 800,
      transform: 'rotate(8deg)',
    }}
  >
    토
  </div>
);

const Image = () =>
  renderOg(
    <StageCard cta='책 달력 보기'>
      <StageSlogan
        lines={['이번 주말,', '책 전시 어때요?']}
        fontSize={61}
        top={52}
      />
      <StageCrop>
        <Calendar />
      </StageCrop>
      <WeekendTab />
    </StageCard>
  );

export default Image;
