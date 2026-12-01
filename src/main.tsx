import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, HashRouter } from 'react-router-dom';
import { STATIC } from './lib/env';
import App from './App';
import { ToastHost } from './ui/toast';
import './index.css';

// GitHub Pages can't rewrite deep links, so the static build uses #/ routes.
const Router = STATIC ? HashRouter : BrowserRouter;

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Router>
      <App />
      <ToastHost />
    </Router>
  </React.StrictMode>,
);
