import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/graduate';
import '@fontsource/anton';
import './index.css';
import App from './App.jsx';
import { StoreProvider } from './lib/store.jsx';
import { UIProvider } from './components/ui.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <StoreProvider>
      <UIProvider>
        <App />
      </UIProvider>
    </StoreProvider>
  </StrictMode>
);
