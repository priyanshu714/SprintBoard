import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CalendarRange, Kanban, LogOut, Plus } from "lucide-react";
import { api, errMsg } from "../api/client";
import { useAuthStore } from "../store/authStore";
import { toast } from "../store/toastStore";
import Avatar from "../components/Avatar";

export default function Boards() {
  const { user, logout } = useAuthStore();
  const nav = useNavigate();
  const [boards, setBoards] = useState(null);
  const [form, setForm] = useState({ title: "", sprintName: "" });

  useEffect(() => {
    api
      .get("/boards")
      .then(({ data }) => setBoards(data.boards))
      .catch((e) => toast.error(errMsg(e)));
  }, []);

  const create = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    try {
      const { data } = await api.post("/boards", {
        title: form.title.trim(),
        sprintName: form.sprintName.trim() || undefined,
      });
      nav(`/boards/${data.board._id}`);
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  return (
    <div className="mx-auto max-w-5xl p-6">
      <header className="mb-8 flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-gradient">
          <Kanban size={18} className="text-white" />
        </span>
        <h1 className="text-xl font-bold text-white">Your boards</h1>
        <div className="ml-auto flex items-center gap-2">
          <Avatar user={user} size={28} />
          <span className="text-sm text-slate-300">{user?.name}</span>
          <button
            onClick={logout}
            className="text-slate-500 hover:text-white"
            title="Sign out"
          >
            <LogOut size={16} />
          </button>
        </div>
      </header>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {boards?.map((b) => (
          <Link
            key={b._id}
            to={`/boards/${b._id}`}
            className="group rounded-xl border border-line bg-surface p-4 transition hover:border-brand/60"
          >
            <h3 className="font-semibold text-white group-hover:text-brand">
              {b.title}
            </h3>
            <p className="mt-1 line-clamp-2 text-xs text-slate-500">
              {b.description || "No description"}
            </p>
            {b.sprintName && (
              <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-brand-gradient px-2.5 py-0.5 text-[11px] font-semibold text-white">
                <CalendarRange size={11} />
                {b.sprintName}
              </span>
            )}
          </Link>
        ))}
        <form
          onSubmit={create}
          className="space-y-2 rounded-xl border border-dashed border-line p-4"
        >
          <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-300">
            <Plus size={14} /> New board
          </p>
          <input
            className="input"
            placeholder="Board title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <input
            className="input"
            placeholder="Sprint name (optional)"
            value={form.sprintName}
            onChange={(e) => setForm({ ...form, sprintName: e.target.value })}
          />
          <button className="btn-primary w-full">Create board</button>
        </form>
      </div>
      {boards?.length === 0 && (
        <p className="mt-6 text-sm text-slate-500">
          No boards yet — create one, or run <code>npm run seed</code> in
          /server.
        </p>
      )}
    </div>
  );
}
