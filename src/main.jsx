import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './styles.css'

createRoot(document.getElementById('root')).render(<App />)

if (/Macintosh.*Electron/.test(navigator.userAgent)) document.documentElement.classList.add('mac-app')
