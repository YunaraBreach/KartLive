<script setup lang="ts">
import { catalog, offers, type Offer } from '../../shared/gifts'

defineProps<{ live?: boolean }>()

// Short captions for the phone-sized broadcast. The console keeps the full descriptions.
const shortEffects: Partial<Record<Offer, string>> = {
  triple: 'Turbo ×3',
  invisible: 'Invisible',
  bomb: 'Bombe',
  shell: 'Missile 1er',
  swap: 'Échange 1er',
  super: 'Turbo ×2,2',
  galaxy: 'Tempête',
  flood: 'Déluge',
  lion: 'Hommage',
}
const rows = offers.map((key) => {
  const gift = catalog[key]
  return {
    ...gift,
    key,
    label: key === 'swap' ? 'Gants' : gift.name,
    effect: shortEffects[key] ?? gift.title,
  }
})
</script>
<template>
  <section class="gift-guide" aria-label="Cadeaux et bonus">
    <h2>
      <svg viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges">
        <path
          fill="#ff5497"
          d="M1 7h14v8H1zM0 4h16v3H0zM3 0h3v1h1v1h2V1h1V0h3v1h1v3h-2V2h-2v2H6V2H4v2H2V1h1z"
        />
        <path fill="#a32970" d="M1 7h14v2H1zM1 14h14v1H1z" />
        <path fill="#ffe354" d="M7 4h2v11H7zM0 5h16v1H0z" />
        <path fill="#fff9cd" d="M7 4h2v3H7z" />
      </svg>
      <template v-if="live">Bonus cadeaux · selon disponibilité</template
      ><template v-else>1 cadeau <span>=</span> 1 bonus</template>
    </h2>
    <ul>
      <li
        v-for="gift in rows"
        :key="gift.key"
        :data-offer="gift.key"
        :style="{ '--tone': gift.color }"
        :aria-label="'1 ' + gift.name + ' = ' + gift.title"
      >
        <i aria-hidden="true">{{ gift.symbol }}</i>
        <span>{{ gift.label }}</span>
        <em>=</em>
        <b>{{ gift.effect }}</b>
      </li>
    </ul>
  </section>
</template>
<style scoped>
.gift-guide {
  min-width: 0;
}
h2 {
  display: flex;
  align-items: center;
  gap: 1cqw;
  margin: 0 0 0.75cqw;
  text-transform: uppercase;
  font: 700 3.45cqw/4cqw 'Barlow Condensed';
  color: var(--cyan);
  letter-spacing: 0.16cqw;
}
h2 svg {
  width: 3.9cqw;
  height: 3.9cqw;
  margin-right: 0.5cqw;
}
h2::after {
  content: '';
  flex: 1;
  height: 0.28cqw;
  margin-left: 1cqw;
  background: linear-gradient(90deg, #5fffea66, #6960aa33);
}
ul {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  grid-auto-flow: column;
  grid-template-rows: repeat(8, 3.94cqw);
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 1.65cqw;
}
li {
  display: flex;
  align-items: center;
  gap: 0.52cqw;
  white-space: nowrap;
  font:
    700 3.32cqw/1 'Barlow Condensed',
    sans-serif;
  color: #faf8ff;
}
li[data-offer='shield'],
li[data-offer='shell'],
li[data-offer='super'] {
  font-size: 3.06cqw;
  letter-spacing: -0.035cqw;
}
i {
  width: 4cqw;
  text-align: center;
  font:
    normal 3.3cqw/1 'Apple Color Emoji',
    'Segoe UI Emoji',
    'Noto Color Emoji',
    sans-serif;
}
em {
  font-style: normal;
  color: #aea4d4;
}
b {
  color: var(--tone);
  font-weight: 700;
}
</style>
