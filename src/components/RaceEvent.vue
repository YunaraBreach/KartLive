<script setup lang="ts">
import { computed } from 'vue'
import { drivers } from '../session'
import { avatar } from '../game/garage'
import { metals, titles } from '../../shared/prestige'
import { catalog, eventDuration } from '../../shared/gifts'
import type { Snapshot } from '../../shared/protocol'
const props = defineProps<{ race: Snapshot }>()
const festival = computed(() => props.race.specials.festival)
const t = computed(() => props.race.elapsed - (festival.value?.at ?? 0))
const lap = computed(() => {
  const l = props.race.specials.lapChange
  return l && props.race.elapsed - l.at < 3 ? l : null
})
const name = (id: number) => drivers.value[id]?.name ?? ''
const event = computed(() => {
  const { welcome } = props.race,
    f = festival.value,
    l = lap.value
  if (welcome)
    return {
      id: welcome.id,
      heading: titles[welcome.rank - 1] + ' rejoint la course',
      color: metals[welcome.rank - 1],
      kind: 'welcome',
      at: welcome.at,
    }
  if (l) {
    const gift = catalog[l.delta > 0 ? 'addLap' : 'removeLap']
    return {
      id: l.id,
      heading: gift.name + ' ' + gift.title + ' • ' + props.race.laps + ' tours au total',
      color: gift.color,
      kind: 'lap',
      at: l.at,
    }
  }
  if (!f) return
  return {
    id: f.id,
    heading:
      f.kind === 'lion'
        ? 'Hommage royal'
        : catalog[f.kind].title + (f.kind === 'galaxy' ? ' • +20 %' : ' • −25 %'),
    color: catalog[f.kind].color,
    kind: f.kind,
    at: f.at,
  }
})
</script>
<template>
  <div v-if="event" class="festival" :class="festival?.kind" :style="{ '--tone': event.color }">
    <svg
      v-if="festival"
      viewBox="0 0 360 404"
      :opacity="Math.min(1, t * 3, (eventDuration - t) * 3)"
      aria-hidden="true"
    >
      <g v-if="festival.kind === 'flood'">
        <path
          v-for="n in 9"
          :key="n"
          d="M-70 0q18 -10 36 0t36 0t36 0t36 0t36 0t36 0t36 0t36 0t36 0t36 0t36 0t36 0t36 0v52H-70z"
          fill="#418bff"
          fill-opacity=".12"
          stroke="#92ffff"
          stroke-opacity=".33"
          :transform="
            'translate(' +
            Math.sin(t * 2 + n) * 28 +
            ' ' +
            (n * 46 - 47 + Math.sin(4 * t + n) * 6) +
            ')'
          "
        />
        <circle
          v-for="n in 44"
          :key="n"
          :cx="((83 * n) % 360) + Math.sin(t * 3 + n) * 7"
          :cy="410 - ((n * 107 + t * ((n % 4) + 3) * 11) % 430)"
          :r="1 + (n % 4)"
          fill="none"
          stroke="#bcfaff"
          opacity=".58"
        />
      </g>
      <g v-else-if="festival.kind === 'galaxy'">
        <g :transform="'rotate(' + t * 24 + ' 180 202)'" fill="none" stroke="#eaaeff" opacity=".45">
          <path
            v-for="n in 5"
            :key="n"
            :transform="'rotate(' + n * 72 + ' 180 202)'"
            d="M170 245C70 236 94 32 342 67"
            stroke-dasharray="2 8 1 4"
          />
        </g>
        <path
          v-for="n in 40"
          :key="n"
          d="M0 -5L1 -1L4 0L1 1L0 5L-1 1L-4 0L-1 -1Z"
          :fill="n % 2 ? '#fff' : '#94faff'"
          :transform="
            'translate(' +
            ((n * 137) % 360) +
            ' ' +
            ((n * 241) % 404) +
            ') scale(' +
            (1 + 0.55 * Math.sin(t * 5 + n)) +
            ')'
          "
        />
        <path
          v-for="n in 9"
          :key="n"
          d="M0 0L26 -34L3 1Z"
          :transform="
            'translate(' +
            (370 - ((n * 57 + t * 130) % 420)) +
            ' ' +
            (((n * 117 + t * 170) % 490) - 32) +
            ')'
          "
          :fill="n % 2 ? '#bd85ff' : '#8aefff'"
          opacity=".88"
        />
      </g>
      <g v-else>
        <g
          v-for="j in 4"
          :key="j"
          :transform="
            'translate(' +
            (j % 2 ? 54 : 306) +
            ' ' +
            (j < 3 ? 128 : 269) +
            ') scale(' +
            ((t * 0.8 + j * 0.23) % 1) +
            ')'
          "
          :opacity="1 - ((t * 0.8 + j * 0.23) % 1)"
        >
          <path
            v-for="n in 16"
            :key="n"
            d="M0 40L3 75L-2 90Z"
            :transform="'rotate(' + n * 22.5 + ')'"
            fill="#ffef80"
          />
        </g>
        <rect
          v-for="n in 56"
          :key="n"
          x="-2"
          y="-3"
          width="4"
          height="7"
          :transform="
            'translate(' +
            (((n * 113) % 360) + Math.cos(n + t * 2) * 8) +
            ' ' +
            (((n * 71 + t * (55 + (n % 7) * 9)) % 424) - 10) +
            ') rotate(' +
            (n + t * 145) +
            ')'
          "
          :fill="n % 2 ? '#ffa72f' : '#fff79a'"
        />
      </g>
    </svg>
    <div class="event" :key="event.kind + event.at" :class="event.kind">
      <svg v-if="event.kind === 'lion'" viewBox="0 0 20 20" shape-rendering="crispEdges">
        <path fill="#fa9526" d="M3 3h14v2h2v10h-3v2h-4v2H8v-2H4v-2H1V5h2z" />
        <path fill="#ffdb58" d="M4 5h12v8h-3v3H7v-3H4z" />
        <path fill="#fff49c" d="M6 4V0l3 2 1-2 2 2 2-2v4zM6 12h8v3H6z" />
        <path fill="#431932" d="M6 8h2v3H6zM12 8h2v3h-2zM8 11h4v2H8z" />
      </svg>
      <img v-else :src="avatar(name(event.id))" alt="" />
      <div>
        <small>{{ event.heading }}</small><strong
          >{{ event.kind === 'lion' ? 'Merci, ' : '' }}{{ name(event.id) }}</strong
        >
      </div>
    </div>
  </div>
</template>
<style scoped>
.festival {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}
.festival.galaxy {
  box-shadow: inset 0 0 13cqw #8a40f9;
  background: radial-gradient(transparent 35%, #9a2bef4d);
}
.festival.flood {
  box-shadow: inset 0 0 15cqw #0abaff;
  background: linear-gradient(#0086ff0a, #26ceff44);
}
.festival.lion {
  box-shadow: inset 0 0 14cqw #ffb924;
}
.event {
  position: absolute;
  top: 23cqw;
  left: 50%;
  transform: translateX(-50%);
  white-space: nowrap;
  display: flex;
  align-items: center;
  gap: 2.4cqw;
  padding: 1.45cqw 4cqw 1.45cqw 2cqw;
  background: linear-gradient(108deg, color-mix(in srgb, var(--tone) 30%, #100a29), #100a29f0 48%);
  border: 0.45cqw solid var(--tone);
  border-radius: 2cqw;
  box-shadow: 0 0.8cqw 0 #120e21bf;
}
.event img,
.event svg {
  width: 9cqw;
  image-rendering: pixelated;
  border-radius: 1cqw;
}
small,
strong {
  display: block;
  line-height: 1;
}
small {
  font: 700 3.55cqw 'Barlow Condensed';
  color: var(--tone);
  text-transform: uppercase;
  letter-spacing: 0.1cqw;
}
strong {
  font: 900 italic 5cqw 'Exo 2';
  color: #fff;
}
.event.lion,
.welcome {
  border-width: 0.6cqw;
  box-shadow: 0 0 6cqw color-mix(in srgb, var(--tone) 60%, transparent);
}
@media (prefers-reduced-motion: no-preference) {
  .event {
    animation: enter 0.35s ease-out both;
  }
  .welcome:after,
  .event.lion:after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(110deg, transparent 38%, #fff6 49%, transparent 60%);
    background-size: 300%;
    animation: shine 1.8s linear infinite;
  }
  @keyframes enter {
    from {
      opacity: 0;
      transform: translate(-50%, -6cqw) scale(0.8);
    }
  }
  @keyframes shine {
    from {
      background-position: 100%;
    }
    to {
      background-position: 0;
    }
  }
}
</style>
