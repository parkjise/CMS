import React from 'react'
import { createRoot } from 'react-dom/client'
import '../gnb-lab/demo.css'
import { GreetingLab } from './GreetingLab'

function App() {
  return (
    <>
      <header className="mast">
        <b>
          <i />
          TENANT <em>UI</em>
        </b>
        <span>Component Library　 /　 Greeting</span>
        <small>02　 GREETING COLLECTION</small>
      </header>
      <GreetingLab />
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
