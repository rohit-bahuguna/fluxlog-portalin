<script setup lang="ts">
import { ref } from 'vue'

const count = ref(0)
const hasError = ref(false)

function incrementCounter() {
  count.value++
  if (count.value === 3) {
    hasError.value = true
  }
}
</script>

<template>
  <div class="container">
    <a href="/" class="back-btn">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M19 12H5M12 19l-7-7 7-7"/>
      </svg>
      Back to Hub
    </a>

    <div class="badge">Vue Environment</div>
    <h1>Vue Sandbox</h1>
    <p>
      This sandbox tracks Vue component failures. In Vue 3, runtime component errors inside actions, watchers, or rendering are routed directly to the global <code>app.config.errorHandler</code> context, which we capture and sync to the ClickHouse store.
    </p>

    <div style="margin-top: 3rem; padding: 1.5rem; background: rgba(255, 255, 255, 0.02); border: 1px solid rgba(255,255,255,0.05); border-radius: 16px;">
      <h3 style="margin-top: 0">Vue 3 Error Handler Test</h3>
      <p style="font-size: 0.85rem; margin-bottom: 1rem;">
        Incrementing the counter to <strong>3</strong> will trigger a component exception.
      </p>
      
      <div v-if="hasError" style="padding: 1.5rem; background: rgba(239, 68, 68, 0.1); border: 1px dashed rgba(239, 68, 68, 0.3); border-radius: 12px; color: #fca5a5; margin-bottom: 1.5rem;">
        <h3 style="margin-top: 0; color: #f87171;">Component Crash Intercepted</h3>
        <p style="font-size: 0.9rem; margin-bottom: 1rem;">
          A runtime Vue exception was caught by <code>app.config.errorHandler</code> and dispatched.
        </p>
        <button 
          @click="count = 0; hasError = false"
          style="padding: 0.5rem 1rem; background: #ef4444; border: none; color: #fff; border-radius: 6px; cursor: pointer; font-weight: 600; font-size: 0.85rem;"
        >
          Reset Application State
        </button>
      </div>

      <button 
        v-else
        @click="incrementCounter"
        style="padding: 0.75rem 1.25rem; background: #42b883; border: none; border-radius: 8px; color: #fff; cursor: pointer; font-weight: bold; font-size: 0.9rem; box-shadow: 0 4px 12px rgba(66, 184, 131, 0.2);"
      >
        Increment Counter ({{ count }} / 3)
      </button>

      <!-- Simulated crash renderer -->
      <div v-if="count === 3">
        {{ (null as any).nonExistentProperty }}
      </div>
    </div>
  </div>
</template>
