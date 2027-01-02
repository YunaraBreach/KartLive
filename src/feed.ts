import { computed, ref, shallowRef } from 'vue'
import { localLink, type LinkInfo } from '../shared/tiktok'
import type { Driver, Snapshot } from '../shared/protocol'

// Both renderers read this state. Only the computer imports the controls.
export const drivers = shallowRef<Driver[]>([])
export const snapshot = shallowRef<Snapshot>()
export const full = ref(false)
export const connected = ref(false)
export const link = shallowRef<LinkInfo>(localLink())
export const external = computed(() => ['live', 'demo', 'retry', 'ended'].includes(link.value.mode))
