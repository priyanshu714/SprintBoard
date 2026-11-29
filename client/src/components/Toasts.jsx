import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useToastStore } from '../store/toastStore';

const styles = {
  error: ['border-red-500/40 bg-red-950/80 text-red-100', AlertCircle],
  success: ['border-emerald-500/40 bg-emerald-950/80 text-emerald-100', CheckCircle2],
  info: ['border-brand/40 bg-surface text-slate-100', Info],
};
export default function Toasts() {
  const { toasts, dismiss } = useToastStore();
  return (
    <div className="fixed bottom-4 right-4 z-[100] flex w-80 flex-col gap-2">
      {toasts.map((t) => {
        const [cls, Icon] = styles[t.type] || styles.info;
        return (
          <div key={t.id} className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm shadow-xl backdrop-blur ${cls}`}>
            <Icon size={16} className="mt-0.5 shrink-0" />
            <span className="flex-1">{t.message}</span>
            <button onClick={() => dismiss(t.id)} className="opacity-60 hover:opacity-100"><X size={14} /></button>
          </div>
        );
      })}
    </div>
  );
}
