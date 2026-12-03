import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Route, Routes, useLocation } from 'react-router-dom';
import { registerSW } from 'virtual:pwa-register';
import './styles.css';
import Today from './pages/Today';
import Suggestions from './pages/Suggestions';
import Creator from './pages/Creator';
import Wardrobe from './pages/Wardrobe';
import AddItem from './pages/AddItem';
import { TabBar } from './components/ui';

registerSW({ immediate: true });
// Demande au navigateur de ne pas effacer les données en cas de manque de place
navigator.storage?.persist?.();

function Shell() {
  const { pathname } = useLocation();
  const hideTabs = pathname.startsWith('/ajouter') || pathname.startsWith('/vetement');
  return (
    <>
      <Routes>
        <Route path="/" element={<Today />} />
        <Route path="/suggestions" element={<Suggestions />} />
        <Route path="/creer" element={<Creator />} />
        <Route path="/garde-robe" element={<Wardrobe />} />
        <Route path="/ajouter" element={<AddItem />} />
        <Route path="/vetement/:id" element={<AddItem />} />
      </Routes>
      {!hideTabs && <TabBar />}
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <Shell />
    </HashRouter>
  </StrictMode>
);
