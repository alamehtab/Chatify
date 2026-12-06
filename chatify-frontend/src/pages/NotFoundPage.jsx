import { Link } from 'react-router-dom';
import Button from '../components/ui/Button';

export default function NotFoundPage() {
  return (
    <div className="flex h-screen-safe flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="text-7xl font-extrabold text-brand-600">404</p>
      <h1 className="text-xl font-semibold">Page not found</h1>
      <p className="max-w-sm text-sm text-slate-500">The page you are looking for does not exist or was moved.</p>
      <Link to="/"><Button>Back to chats</Button></Link>
    </div>
  );
}
