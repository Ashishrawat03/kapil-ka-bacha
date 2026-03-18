import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import Header from './components/Header';
import Landing from './pages/Landing';
import Options from './pages/Options';
import AppPage from './pages/AppPage';

// Lazy load PeerPage for code splitting
const PeerPage = lazy(() => import('./pages/PeerPage'));

function App() {
  return (
    <BrowserRouter>
      <Header />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/options" element={<Options />} />
        <Route path="/app" element={<AppPage />} />
        <Route
          path="/peer"
          element={
            <Suspense fallback={
              <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--color-bg)' }}>
                <div className="text-center">
                  <div className="text-4xl animate-float mb-4">🤟</div>
                  <p style={{ color: 'var(--color-text-secondary)' }}>Loading Peer Connect...</p>
                </div>
              </div>
            }>
              <PeerPage />
            </Suspense>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
