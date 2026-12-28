import React from 'react'
import { createRoot } from 'react-dom/client'
import '../gnb-lab/demo.css'
import { SelectLab } from './SelectLab'

function App() {
  return (
    <>
      <header className="mast">
        <b>
          <i />
          TENANT <em>UI</em>
        </b>
        <span>Component Library　 /　 Select</span>
        <small>08　 SELECT COLLECTION</small>
      </header>
      <SelectLab />
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
