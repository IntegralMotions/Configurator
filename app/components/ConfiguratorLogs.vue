<template>
  <section class="fixed inset-x-0 bottom-0 z-[100] flex flex-col border-t border-default bg-default shadow-2xl"
    :style="{ height: panelHeight }" aria-label="Device logs">
    <div v-if="open && !expanded" role="separator" aria-label="Resize log panel" aria-orientation="horizontal"
      :aria-valuenow="height" :aria-valuemin="160" :aria-valuemax="maxHeight" tabindex="0"
      class="absolute inset-x-0 -top-2 flex h-4 cursor-row-resize touch-none items-center justify-center focus-visible:outline-2 focus-visible:outline-primary"
      @pointerdown="startResize" @pointermove="resize" @pointerup="endResize" @pointercancel="endResize"
      @keydown.up.prevent="adjustHeight(20)" @keydown.down.prevent="adjustHeight(-20)">
      <span class="h-1 w-12 rounded-full bg-muted" />
    </div>
    <div class="flex min-h-12 items-center gap-2 px-4 py-2">
      <button type="button" class="flex shrink-0 items-center gap-2 font-semibold" :aria-expanded="open" @click="open = !open">
        <UIcon :name="open ? 'i-lucide-chevron-down' : 'i-lucide-chevron-up'" />
        <UIcon name="i-lucide-terminal" /> Logs
      </button>
      <UBadge :color="state === 'live' ? 'success' : state === 'error' ? 'error' : 'neutral'" variant="subtle">
        {{ stateLabel }}
      </UBadge>
      <span class="shrink-0 text-xs text-muted">{{ entries.length }} / 5000</span>
      <div v-if="!open && latestEntry" class="min-w-0 flex-1 truncate px-2 text-center font-mono text-xs text-muted"
        :title="`${formatBootTime(latestEntry.timestamp)} [${logLevelName(latestEntry.level)}] ${formatLogEntry(latestEntry)}`">
        {{ formatBootTime(latestEntry.timestamp) }} [{{ logLevelName(latestEntry.level) }}] {{ formatLogEntry(latestEntry) }}
      </div>
      <div class="ml-auto flex shrink-0 items-center gap-2">
        <UButton v-if="state === 'error' && connected" size="xs" variant="soft" @click="$emit('retry')">Retry</UButton>
        <UButton v-if="open" size="xs" variant="ghost" :aria-label="expanded ? 'Restore panel size' : 'Expand logs'"
          :icon="expanded ? 'i-lucide-minimize-2' : 'i-lucide-maximize-2'" @click="expanded = !expanded" />
        <UButton size="xs" variant="ghost" :aria-label="open ? 'Collapse logs' : 'Open logs'"
          :icon="open ? 'i-lucide-chevron-down' : 'i-lucide-chevron-up'" @click="open = !open" />
      </div>
    </div>
    <template v-if="open">
      <div class="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-default px-4 py-2 text-sm">
        <div class="flex items-center gap-2">
          <span id="log-level-label">Levels</span>
          <USelectMenu v-model="selectedLevels" :items="levelOptions" value-key="value" multiple
            :search-input="false" :portal="false" aria-labelledby="log-level-label" class="w-40">
            <span class="truncate">{{ levelSummary }}</span>
          </USelectMenu>
        </div>
        <label class="flex items-center gap-2"><input v-model="autoScroll" type="checkbox"> Auto-scroll</label>
        <UButton size="xs" variant="soft" @click="$emit('clear')">Clear</UButton>
        <span class="text-xs text-muted">Time since boot · wraps after ~49.7 days</span>
      </div>
      <div v-if="error" class="border-t border-default px-4 py-2 text-sm text-error" role="alert">{{ error }}</div>
      <div ref="scroller" class="min-h-0 flex-1 overflow-auto border-t border-default px-4 py-2 font-mono text-xs" tabindex="0">
        <p v-if="filteredEntries.length === 0" class="py-4 text-muted">No log entries to display.</p>
        <div v-for="(entry, index) in filteredEntries" :key="index" class="flex gap-3 border-b border-default/50 py-1">
          <span class="shrink-0 text-muted">{{ formatBootTime(entry.timestamp) }}</span>
          <span class="w-28 shrink-0 text-muted">[{{ logLevelName(entry.level) }}]</span>
          <span class="min-w-0 whitespace-pre-wrap break-words">{{ formatLogEntry(entry) }}</span>
        </div>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import { formatBootTime, formatLogEntry, logLevelName, LOG_LEVEL_NAMES, type LogStreamState } from '../utils/logs'
import type { LogEntry } from '../../shared/types/types'

const props = defineProps<{ entries: LogEntry[], state: LogStreamState, error: string | null, connected: boolean }>()
const emit = defineEmits<{ retry: [], clear: [], resize: [height: string] }>()
const open = ref(false)
const expanded = ref(false)
const height = ref(280)
const maxHeight = ref(600)
let resizing = false
const autoScroll = ref(true)
const selectedLevels = ref(LOG_LEVEL_NAMES.map((_, index) => index))
const knownUnknownLevels = new Set<number>()
const scroller = ref<HTMLElement | null>(null)
const latestEntry = computed(() => props.entries.at(-1))
const panelHeight = computed(() => !open.value ? '3rem' : expanded.value ? '100dvh' : `min(${height.value}px, 90dvh)`)
function adjustHeight(delta: number) {
  maxHeight.value = Math.max(160, Math.floor(window.innerHeight * 0.9))
  height.value = Math.max(160, Math.min(maxHeight.value, height.value + delta))
}
function startResize(event: PointerEvent) {
  if (event.button !== 0) return
  event.preventDefault()
  resizing = true
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  resize(event)
}
function resize(event: PointerEvent) {
  if (!resizing) return
  maxHeight.value = Math.max(160, Math.floor(window.innerHeight * 0.9))
  height.value = Math.max(160, Math.min(maxHeight.value, window.innerHeight - event.clientY))
}
function endResize(event: PointerEvent) {
  resizing = false
  const target = event.currentTarget as HTMLElement
  if (target.hasPointerCapture(event.pointerId)) target.releasePointerCapture(event.pointerId)
}
watch(panelHeight, value => emit('resize', value), { immediate: true })
const stateLabel = computed(() => ({ disconnected: 'Disconnected', waiting: 'Starting', history: 'Loading history', live: 'Live', error: 'Stopped' })[props.state])
const levels = computed(() => [...new Set([...LOG_LEVEL_NAMES.map((_, index) => index), ...knownUnknownLevels, ...props.entries.map(entry => entry.level)])].sort((a, b) => a - b))
const levelOptions = computed(() => levels.value.map(value => ({ label: logLevelName(value), value })))
watch(levels, values => {
  for (const value of values) {
    if ((value < 0 || value >= LOG_LEVEL_NAMES.length || !Number.isInteger(value)) && !knownUnknownLevels.has(value)) {
      knownUnknownLevels.add(value)
      selectedLevels.value = [...selectedLevels.value, value]
    }
  }
}, { immediate: true })
const levelSummary = computed(() => selectedLevels.value.length === levels.value.length ? 'All levels' : selectedLevels.value.length === 0 ? 'No levels' : `${selectedLevels.value.length} selected`)
const filteredEntries = computed(() => props.entries.filter(entry => selectedLevels.value.includes(entry.level)))
watch([filteredEntries, open, expanded], async () => {
  if (!autoScroll.value) return
  await nextTick()
  if (scroller.value) scroller.value.scrollTop = scroller.value.scrollHeight
}, { flush: 'post' })
</script>
