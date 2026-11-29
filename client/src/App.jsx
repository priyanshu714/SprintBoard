import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuthStore } from './store/authStore';
import Login from './pages/Login';
import Boards from './pages/Boards';
import BoardView from './pages/BoardView';
import Toasts from './components/Toasts';

function Protected({ children }) {
  const { user, ready } = useAuthStore();
  if (!ready) return <div className="flex h-full items-center justify-center text-slate-400"><Loader2 className="animate-spin" /></div>;
  return user ? children : <Navigate to="/login" replace />;
}

export default function App() {
  const init = useAuthStore((s) => s.init);
  useEffect(() => { init(); }, [init]);
  return (
    <>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<Protected><Boards /></Protected>} />
        <Route path="/boards/:boardId" element={<Protected><BoardView /></Protected>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toasts />
    </>
  );
}
