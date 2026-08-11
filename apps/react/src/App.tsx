import { useState } from 'react'
import { FluxLogErrorBoundary } from '@fluxlog/react'
import './App.css'

function BuggyCounter() {
  const [count, setCount] = useState(0)

  if (count === 3) {
    throw new Error('Simulated React rendering crash triggered by counter!')
  }

  return (
    <button 
      onClick={() => setCount(prev => prev + 1)}
      style={{
        padding: '0.75rem 1.25rem',
        background: '#818cf8',
        border: 'none',
        borderRadius: '8px',
        color: '#fff',
        cursor: 'pointer',
        fontWeight: 'bold',
        fontSize: '0.9rem',
        marginTop: '1rem',
        display: 'inline-block',
        boxShadow: '0 4px 12px rgba(129, 140, 248, 0.2)',
        transition: 'background-color 0.2s'
      }}
      onMouseOver={(e) => (e.currentTarget.style.backgroundColor = '#6366f1')}
      onMouseOut={(e) => (e.currentTarget.style.backgroundColor = '#818cf8')}
    >
      Increment Counter ({count} / 3)
    </button>
  )
}

function App() {
  const [resetKey, setResetKey] = useState(0)

  return (
    <div className="container">
      <a href="/" className="back-btn">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M19 12H5M12 19l-7-7 7-7"/>
        </svg>
        Back to Hub
      </a>
      
      <div className="badge">React Environment</div>
      <h1>React Sandbox</h1>
      <p>
        This page isolates application rendering trees within <code>FluxLogErrorBoundary</code> from the <code>@fluxlog/react</code> adapter package. When a component triggers an uncaught React render loop exception, the boundary intercepts the call, renders a fallback interface, and dispatches the stack details to the FluxLog diagnostic queue.
      </p>

      <div style={{ marginTop: '3rem', padding: '1.5rem', background: 'rgba(255, 255, 255, 0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '16px' }}>
        <h3 style={{ marginTop: 0 }}>Vite React Boundary Test</h3>
        <p style={{ fontSize: '0.85rem', marginBottom: '1rem' }}>
          Click the button below to increment state. Once the count reaches <strong>3</strong>, it will throw a render error.
        </p>
        <FluxLogErrorBoundary
          key={resetKey}
          fallback={(error) => (
            <div style={{
              padding: "2rem",
              background: "rgba(239, 68, 68, 0.1)",
              border: "1px dashed rgba(239, 68, 68, 0.3)",
              borderRadius: "12px",
              color: "#fca5a5",
              marginTop: "1.5rem"
            }}>
              <h3 style={{ margin: "0 0 0.5rem 0", color: "#f87171" }}>React ErrorBoundary Triggered</h3>
              <p style={{ margin: "0 0 1rem 0", fontSize: "0.9rem", opacity: 0.9 }}>
                {error.message || "An uncaught runtime render crash occurred."}
              </p>
              <button 
                onClick={() => setResetKey(k => k + 1)}
                style={{
                  padding: "0.5rem 1rem",
                  background: "#ef4444",
                  border: "none",
                  color: "#fff",
                  borderRadius: "6px",
                  cursor: "pointer",
                  fontWeight: 600,
                  fontSize: "0.85rem"
                }}
              >
                Recover & Reset View
              </button>
            </div>
          )}
        >
          <BuggyCounter />
        </FluxLogErrorBoundary>
      </div>
    </div>
  )
}

export default App
