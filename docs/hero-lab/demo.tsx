import React from 'react'
import { createRoot } from 'react-dom/client'
import '../gnb-lab/demo.css'
import { HeroLab } from './HeroLab'

function App() {
  return (
    <>
      <header className="mast">
        <b>
          <i />
          TENANT <em>UI</em>
        </b>
        <span>Component Library　 /　 Hero Banner</span>
        <small>04　 HERO COLLECTION</small>
      </header>
      <HeroLab />
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
