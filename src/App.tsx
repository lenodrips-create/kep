import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AppShell from './pages/AppShell';
import Dashboard from './pages/Dashboard';
import TemplatesPage from './pages/Templates';
import Integrations from './pages/Integrations';
import { Spinner } from './ui/controls';

const Editor = lazy(() => import('./editor/Editor'));

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/templates" element={<TemplatesPage />} />
        <Route path="/integrations" element={<Integrations />} />
      </Route>
      <Route
        path="/editor/:projectId"
        element={
          <Suspense fallback={<div className="grid h-full place-items-center"><Spinner /></div>}>
            <Editor />
          </Suspense>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
