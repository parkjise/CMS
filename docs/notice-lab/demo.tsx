import React from 'react'
import { createRoot } from 'react-dom/client'
import '../gnb-lab/demo.css'
import { NoticeLab } from './NoticeLab'

function App() {
  return (
    <>
      <header className="mast">
        <b>
          <i />
          TENANT <em>UI</em>
        </b>
        <span>Component Library　 /　 Notice Board</span>
        <small>03　 NOTICE COLLECTION</small>
      </header>
      <NoticeLab />
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
