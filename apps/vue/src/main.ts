import { createApp } from 'vue'
import { createFluxLog } from '@fluxlog/vue'
import './style.css'
import App from './App.vue'

const app = createApp(App)

// @fluxlog/vue plugin installs app.config.errorHandler and forwards
// component crashes to the active FluxLog SDK instance.
app.use(createFluxLog())

app.mount('#app')
