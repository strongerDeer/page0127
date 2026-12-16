import { loadBingoAdmin } from '@/features/admin-bingo/api/load';
import {
  createThreadPost,
  publishBingo,
} from '@/features/admin-bingo/api/publish';
import { BingoManager } from '@/features/admin-bingo/ui/BingoManager';

export default async function BingoAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ version?: string }>;
}) {
  const data = await loadBingoAdmin(Number((await searchParams).version));
  if (!data)
    return (
      <p role='alert'>
        빙고 데이터를 불러오지 못했어요. 데이터베이스 연결과 문항 설정을 확인해
        주세요.
      </p>
    );
  return (
    <BingoManager
      key={data.selected.version + data.selected.title}
      {...data}
      publish={publishBingo}
      createPost={createThreadPost}
    />
  );
}
