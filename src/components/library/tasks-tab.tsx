const isCathedralTask = task.clubId === null;

{/* Eliminar: solo disponible para tareas propias del club, nunca para Cátedra */}
{canWrite && !isCathedralTask && onDelete && (
  <button
    type="button"
    onClick={() => onDelete(task)}
    className="rounded-2xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-black text-rose-700 hover:bg-rose-100"
  >
    Eliminar tarea
  </button>
)}

{/* Copiar a Mi club: disponible también para tareas de Cátedra */}
{canWrite && onDuplicateToClub && (
  <button
    type="button"
    onClick={() => onDuplicateToClub(task)}
    className="rounded-2xl border border-brand-600 bg-brand-600/10 px-3.5 py-2 text-xs font-black text-brand-700 hover:bg-brand-600/20"
  >
    {isCathedralTask ? "Copiar a Mi club" : "Duplicar tarea"}
  </button>
)}
