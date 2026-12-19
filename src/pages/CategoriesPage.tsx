import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Trash2 } from "lucide-react";
import { useAuth } from "../lib/auth";
import { Badge, Button, Card, Field, Input, Textarea } from "../components/ui";
import { errorMessage, ticketsApi } from "../lib/api";

export default function CategoriesPage() {
  const { user } = useAuth();
  const [editing, setEditing] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const queryClient = useQueryClient();
  const categories = useQuery({ queryKey: ["categories"], queryFn: ticketsApi.categories });
  const save = useMutation({
    mutationFn: () => editing ? ticketsApi.updateCategory(editing, { name, description: description || null }) : ticketsApi.createCategory({ name, description: description || undefined }),
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["categories"] }); reset(); },
    onError: (e) => setError(errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: (id: number) => ticketsApi.deleteCategory(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["categories"] }),
  });
  const reset = () => { setEditing(null); setName(""); setDescription(""); setError(""); };
  const startEdit = (id: number, currentName: string, currentDescription: string | null) => { setEditing(id); setName(currentName); setDescription(currentDescription ?? ""); setError(""); };

  if (user?.role !== "admin") return <Card className="p-8 text-center text-sm text-slate-500">Недостаточно прав для управления категориями</Card>;

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-semibold">Категории обращений</h1><p className="mt-1 text-sm text-slate-500">Справочник типов обращений</p></div>
      <Card className="p-5">
        <h2 className="mb-4 font-semibold">{editing ? "Редактировать категорию" : "Новая категория"}</h2>
        <div className="grid gap-4 md:grid-cols-[250px_1fr_auto]"><Field label="Название"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Например: Доступ" /></Field><Field label="Описание"><Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} placeholder="Краткое описание" /></Field><div className="flex items-end gap-2"><Button onClick={() => save.mutate()} disabled={!name.trim() || save.isPending}>{editing ? "Сохранить" : "Добавить"}</Button>{editing && <Button variant="secondary" onClick={reset}>Отмена</Button>}</div></div>
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      </Card>
      <Card>
        {categories.data?.length === 0 ? <div className="grid h-48 place-items-center text-sm text-slate-500">Категории не добавлены</div> : <div className="divide-y divide-slate-100 dark:divide-slate-800">{categories.data?.map((category) => <div key={category.id} className="flex items-center px-5 py-4"><div className="min-w-0 flex-1"><div className="flex items-center gap-2"><span className="font-medium">{category.name}</span><Badge>#{category.id}</Badge></div>{category.description && <p className="mt-1 text-sm text-slate-500">{category.description}</p>}</div><Button variant="ghost" className="h-9 w-9 px-0" onClick={() => startEdit(category.id, category.name, category.description)} aria-label="Редактировать"><Pencil size={16} /></Button><Button variant="ghost" className="h-9 w-9 px-0 text-red-600" onClick={() => remove.mutate(category.id)} aria-label="Удалить"><Trash2 size={16} /></Button></div>)}</div>}
      </Card>
    </div>
  );
}
