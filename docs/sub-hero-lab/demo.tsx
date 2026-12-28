import React from 'react'
import { createRoot } from 'react-dom/client'
import '../gnb-lab/demo.css'
import { SubHeroLab } from './SubHeroLab'

function App() {
  return (
    <>
      <header className="mast">
        <b>
          <i />
          TENANT <em>UI</em>
        </b>
        <span>Component Library　 /　 Sub Hero</span>
        <small>06　 SUB HERO COLLECTION</small>
      </header>
      <SubHeroLab />
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
