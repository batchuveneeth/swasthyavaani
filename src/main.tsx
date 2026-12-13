import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/noto-sans-telugu/400.css'
import '@fontsource/noto-sans-telugu/500.css'
import '@fontsource/noto-sans-telugu/600.css'
import '@fontsource/noto-sans-telugu/700.css'
import './styles.css'
import App from './App'
import { Showcase } from './showcase/Showcase'
import { registerServiceWorker } from './pwa/registerSw'

const root = document.getElementById('root')
if (!root) throw new Error('Root element #root not found')

void registerServiceWorker()

// A laptop (wide screen with a mouse) shows the app inside a phone; phones and tablets get the app itself.
const onLaptop = window.self === window.top && window.matchMedia('(min-width: 700px) and (hover: hover)').matches

// Inside the laptop phone, leave room for the drawn status bar.
if (window.self !== window.top) document.documentElement.classList.add('in-phone')

createRoot(root).render(
  <StrictMode>
    {onLaptop ? <Showcase /> : <App />}
  </StrictMode>,
)
