import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useDocumentTitle } from './hooks/useDocumentTitle';
import { NotFound } from './pages/NotFound';
import { Story } from './story/Story';

// Page titles by route. The prerender script uses these for each page's static HTML.
export const TITLES = {
  '/': 'Gabe Soler | Robots, agents, side quests',
  '/design': 'Design | Gabriel Soler',
  '/photography': 'Photography | Gabriel Soler',
};

export function App() {
  const { pathname } = useLocation();
  useDocumentTitle(TITLES[pathname] ?? TITLES['/']);

  return (
    <Routes>
      <Route path="/" element={<Story />} />

      {/* Addresses from the previous site open the story on that slide. */}
      <Route path="/design" element={<Story start="design" />} />
      <Route path="/photography" element={<Story start="photography" />} />
      <Route path="/index.html" element={<Navigate to="/" replace />} />
      <Route path="/design.html" element={<Navigate to="/design" replace />} />
      <Route path="/photography.html" element={<Navigate to="/photography" replace />} />

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
