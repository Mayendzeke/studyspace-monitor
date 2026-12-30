import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './styles.css'
import './motion-system.css'
import './navigation-experience.css'
import './monitor-premium-3d.css'
import './studyspace-visual-system.css'
import './mobile-experience-polish.css'
import './depth-experience.css'
import './responsive-shell-audit.css'
import './splash-experience.css'
import './studyspace-family-theme.css'
import './mobile-native-experience.css'
import { registerSW } from 'virtual:pwa-register'

registerSW({ immediate: true })

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
