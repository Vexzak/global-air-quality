import ReactDOM from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import './index.css';
import App from './App.jsx';

// StrictMode is intentionally omitted: React 18's double-invoked effects can
// re-initialise Leaflet containers, which throws "Map container is already
// initialized".
ReactDOM.createRoot(document.getElementById('root')).render(<App />);
