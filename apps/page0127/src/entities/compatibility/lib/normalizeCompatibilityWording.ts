const ENDINGS: Record<string, string> = {
  가: '이',
  는: '은',
  를: '을',
  와: '과',
  랑: '이랑',
  로: '으로',
  예요: '이에요',
  였어요: '이었어요',
  였다: '이었다',
  였던: '이었던',
  였고: '이었고',
  라서: '이라서',
  라고: '이라고',
  라는: '이라는',
  라면: '이라면',
  라며: '이라며',
};

/** 이전에 저장된 AI 결과도 현재 이름으로 읽히도록 조사와 어미를 함께 맞춘다. */
export const normalizeCompatibilityWording = (text: string): string =>
  text.replace(
    /(?<![\p{L}\p{N}])케미(예요|였어요|였다|였던|였고|라서|라고|라는|라면|라며|랑|는|가|를|와|로)?(?=$|[^\p{L}\p{N}]|도|만|의|부터|까지|처럼|보다|에서)/gu,
    (_, ending: string | undefined) => '궁합' + (ending ? ENDINGS[ending] : '')
  );
