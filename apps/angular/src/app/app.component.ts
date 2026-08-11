import { Component } from '@angular/core';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [],
  template: `
    <div class="container">
      <a href="/" class="back-btn">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M19 12H5M12 19l-7-7 7-7"/>
        </svg>
        Back to Hub
      </a>

      <div class="badge">Angular Environment</div>
      <h1>Angular Sandbox</h1>
      <p>
        This sandbox tests error handling in Angular applications. Angular maps async execution contexts using Zone.js. Uncaught errors are intercepted globally by providing a custom <code>ErrorHandler</code> token.
      </p>

      <div style="margin-top: 3rem; padding: 1.5rem; background: rgba(255, 255, 255, 0.02); border: 1px solid rgba(255,255,255,0.05); border-radius: 16px;">
        <h3 style="margin-top: 0">Angular ErrorHandler Test</h3>
        <p style="font-size: 0.85rem; margin-bottom: 1rem;">
          Click the button below to increment the count. Once the count reaches <strong>3</strong>, it will throw an exception caught by Angular.
        </p>

        @if (hasError) {
          <div style="padding: 1.5rem; background: rgba(239, 68, 68, 0.1); border: 1px dashed rgba(239, 68, 68, 0.3); border-radius: 12px; color: #fca5a5; margin-bottom: 1.5rem;">
            <h3 style="margin-top: 0; color: #f87171;">Angular Exception Caught</h3>
            <p style="font-size: 0.9rem; margin-bottom: 1rem;">
              A lifecycle exception was intercepted by the custom <code>ErrorHandler</code> provider.
            </p>
            <button 
              (click)="resetCounter()"
              style="padding: 0.5rem 1rem; background: #ef4444; border: none; color: #fff; border-radius: 6px; cursor: pointer; font-weight: 600; font-size: 0.85rem;"
            >
              Reset Application State
            </button>
          </div>
        } @else {
          <button 
            (click)="incrementCounter()"
            style="padding: 0.75rem 1.25rem; background: #dd0031; border: none; border-radius: 8px; color: #fff; cursor: pointer; font-weight: bold; font-size: 0.9rem; box-shadow: 0 4px 12px rgba(221, 0, 49, 0.2);"
          >
            Increment Counter ({{ count }} / 3)
          </button>
        }
      </div>
    </div>
  `,
  styles: [`
    .container {
      max-width: 650px;
    }
    h1 {
      font-family: 'Outfit', sans-serif;
      font-size: 2.5rem;
      margin-bottom: 1rem;
      background: linear-gradient(135deg, #ffffff 0%, #cbd5e1 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      letter-spacing: -0.01em;
    }
    h3 {
      font-family: 'Outfit', sans-serif;
      font-size: 1.25rem;
      margin-top: 2rem;
      margin-bottom: 0.5rem;
      color: #ffffff;
    }
    p {
      color: #9ca3af;
      line-height: 1.6;
      margin-bottom: 1.5rem;
    }
    .back-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      color: #818cf8;
      text-decoration: none;
      font-weight: 600;
      font-size: 0.9rem;
      margin-bottom: 3rem;
      transition: gap 0.2s;
    }
    .back-btn:hover {
      gap: 0.75rem;
    }
    .badge {
      display: inline-block;
      padding: 0.4rem 0.8rem;
      background: rgba(221, 0, 49, 0.1);
      border: 1px solid rgba(221, 0, 49, 0.2);
      border-radius: 99px;
      color: #dd0031;
      font-size: 0.8rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      margin-bottom: 1rem;
    }
    code {
      background: rgba(255, 255, 255, 0.08);
      padding: 0.15rem 0.4rem;
      border-radius: 4px;
      font-family: monospace;
      font-size: 0.9em;
      color: #a5b4fc;
    }
  `],
})
export class AppComponent {
  count = 0;
  hasError = false;

  incrementCounter() {
    this.count++;
    if (this.count === 3) {
      this.hasError = true;
      // Throw exception to be caught by ErrorHandler
      throw new Error("Simulated Angular component click handler exception!");
    }
  }

  resetCounter() {
    this.count = 0;
    this.hasError = false;
  }
}
