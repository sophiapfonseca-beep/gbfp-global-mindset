import React, { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import '@fontsource-variable/source-serif-4';
import '@fontsource/rubik/400.css';
import '@fontsource/rubik/500.css';
import '@fontsource/rubik/700.css';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import './styles.css';
import Layout from './components/Layout.jsx';
import Home from './pages/Home.jsx';
const Direct = lazy(() => import('./pages/Direct.jsx'));
const Admin = lazy(() => import('./pages/Admin.jsx'));
const Result = lazy(() => import('./pages/Result.jsx')); // charts load only on the report page
import NotFound from './pages/NotFound.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route
            path="/result"
            element={
              <Suspense fallback={<div className="wrap state" aria-busy="true"><div className="loader"><span /><span /><span /></div></div>}>
                <Result />
              </Suspense>
            }
          />
          <Route
            path="/r"
            element={
              <Suspense fallback={null}>
                <Direct />
              </Suspense>
            }
          />
          <Route
            path="/admin"
            element={
              <Suspense fallback={null}>
                <Admin />
              </Suspense>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </React.StrictMode>,
);
