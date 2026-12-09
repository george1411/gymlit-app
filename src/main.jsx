import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import './styles.css';
import App from './App';

// Ask the browser not to evict our data under storage pressure (data lives only on this phone).
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

createRoot(document.getElementById('root')).render(<App />);
