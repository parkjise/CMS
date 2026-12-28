import React from 'react'
import { createRoot } from 'react-dom/client'
import '../gnb-lab/demo.css'
import { FullPageLab } from './FullPageLab'

function App() {
  return (
    <>
      <header className="mast">
        <b>
          <i />
          TENANT <em>UI</em>
        </b>
        <span>Component Library　 /　 Full Page</span>
        <small>07　 FULL PAGE COLLECTION</small>
      </header>
      <FullPageLab />
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
