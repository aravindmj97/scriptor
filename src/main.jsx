import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import QuickNote from './QuickNote.jsx'
import './styles.css'

createRoot(document.getElementById('root')).render(new URLSearchParams(location.search).has('quick') ? <QuickNote /> : <App />)

if (/Macintosh.*Electron/.test(navigator.userAgent)) document.documentElement.classList.add('mac-app')
