import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import '@fontsource/barlow-condensed/700-italic.css';
import '@fontsource/barlow-condensed/800-italic.css';
import '@fontsource/barlow-condensed/600-italic.css';
import './styles.css';
import App from './App';

// Ask the browser not to evict our data under storage pressure (data lives only on this phone).
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

class Guard extends React.Component {
  state = { err: null };
  static getDerivedStateFromError(err) { return { err }; }
  componentDidCatch(err, info) { window.__glCrash?.((err && err.stack || String(err)) + '\n' + (info?.componentStack || '').split('\n').slice(0, 6).join('\n')); }
  render() { return this.state.err ? null : this.props.children; }
}

createRoot(document.getElementById('root')).render(<Guard><App /></Guard>);
requestAnimationFrame(() => { window.__glMounted = true; });
