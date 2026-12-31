import React from 'react'
import { createRoot } from 'react-dom/client'
import '../gnb-lab/demo.css'
import { SectionsLab } from './SectionsLab'

function App() {
  return (
    <>
      <header className="mast">
        <b>
          <i />
          TENANT <em>UI</em>
        </b>
        <span>Component Library　 /　 Content Sections</span>
        <small>05　 SECTIONS COLLECTION</small>
      </header>
      <SectionsLab standalone />
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
