import React from 'react';
import ReactDOM from 'react-dom/client';
import { SwapApp } from './swap-app';
import './styles.css';

const API_BASE = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? '' : '');

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <SwapApp apiBase={API_BASE} />
  </React.StrictMode>
);

