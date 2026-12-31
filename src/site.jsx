import App from './App'
import ReactDOM from 'react-dom/client'
import React from 'react'

/**
 * Site bootstrap — everything the public site needs (fonts, tokens, App).
 * Reaching this file is only possible when the pathname is NOT /admin (see
 * main.jsx), so the admin dashboard never pulls Lenis, GSAP effects, the
 * 3D chunk, grain, cursor or the preloader.
 */
import '@fontsource-variable/fraunces/opsz.css'
import '@fontsource-variable/fraunces/opsz-italic.css'
import '@fontsource-variable/dm-sans'
import '@fontsource/noto-serif-tamil/400.css'
import '@fontsource/noto-serif-tamil/600.css'
import '@fontsource/mukta-malar/400.css'
import '@fontsource/mukta-malar/600.css'
import './index.css'
import './cinema.css'
import './ambience.css'
import './sangam.css'
import './house.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
import './festival.css'
import './ambient.css'
import './wheel.css'
