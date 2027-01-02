import { createApp, h, ref } from 'vue'
import './theme'
import Mobile from './Mobile.vue'

// A new QR code can reopen the same tab, changing only the fragment.
const scan = ref(0)
window.addEventListener('hashchange', () => {
  if (location.hash) scan.value++
})
createApp({ render: () => h(Mobile, { key: scan.value }) }).mount('#app')
