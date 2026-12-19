import { Button } from "./ui";

type PaginationProps = {
  page: number;
  setPage: (page: number) => void;
  busy: boolean;
  hasNext: boolean;
};

export default function Pagination({ page, setPage, busy, hasNext }: PaginationProps) {
  if (!page && !hasNext) return null;
  return (
    <nav aria-label="Страницы" className="flex items-center justify-between">
      <Button variant="secondary" disabled={!page || busy} onClick={() => setPage(page - 1)}>
        Назад
      </Button>
      <span>Страница {page + 1}</span>
      <Button variant="secondary" disabled={busy || !hasNext} onClick={() => setPage(page + 1)}>
        Далее
      </Button>
    </nav>
  );
}
