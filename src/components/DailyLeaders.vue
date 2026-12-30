<script setup lang="ts">
import type { DailyEntry, Driver } from '../../shared/protocol'

defineProps<{ entries: DailyEntry[]; winner?: Driver }>()
</script>

<template>
  <section class="daily" aria-label="Victoires du jour">
    <h2>
      <svg viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges">
        <path
          fill="#f28a36"
          d="M1 3h14v4h-1v1h-2v1H4V8H2V7H1zm2 2v1h1v1h8V6h1V5zM7 9h2v4H7z"
          fill-rule="evenodd"
        />
        <path fill="#ffdc49" d="M4 2h8v6h-1v1h-1v1H6V9H5V8H4zM5 12h6v1h1v2H4v-2h1z" />
        <path fill="#fffada" d="M4 2h8v1H4zM5 3h2v4H5zM5 12h6v1H5z" />
        <path fill="#ff9e38" d="M10 3h2v5h-2zM4 14h8v1H4z" />
      </svg>
      Victoires du jour
    </h2>
    <ol v-if="entries.length">
      <li
        v-for="(entry, i) in entries"
        :key="Number(entry.bot) + entry.name"
        :class="{ winner: winner?.name === entry.name && winner.bot === entry.bot }"
      >
        <b>{{ i + 1 }}</b>
        <span class="pilot">
          <span :title="entry.name">{{ entry.name }}</span>
          <svg
            v-if="entry.bot"
            role="img"
            aria-label="Bot"
            viewBox="0 0 12 10"
            shape-rendering="crispEdges"
          >
            <path
              fill="currentColor"
              fill-rule="evenodd"
              d="M5 0h2v2h3v2h2v4h-2v2H2V8H0V4h2V2h3zm-2 5v2h2V5zm4 0v2h2V5z"
            />
          </svg>
        </span>
        <strong :key="entry.wins">{{ entry.wins }}</strong>
      </li>
    </ol>
    <p v-else>Qui décrochera la première victoire ?</p>
  </section>
</template>

<style scoped>
.daily {
  border-left: 0.35cqw solid #504379;
  padding: 0 0.45cqw 0 2.4cqw;
}
h2 {
  display: flex;
  align-items: center;
  gap: 1.55cqw;
  margin: 0;
  color: var(--yellow);
  font: 700 3.4cqw/4cqw 'Barlow Condensed';
  text-transform: uppercase;
  letter-spacing: 0.19cqw;
}
svg {
  width: 4cqw;
  height: 4cqw;
}
ol {
  list-style: none;
  padding: 0;
  margin: 0.8cqw 0 0;
  display: grid;
  gap: 0.45cqw;
}
li {
  --medal: #ffb27b;
  display: grid;
  align-items: center;
  gap: 1.5cqw;
  grid-template-columns: 4cqw minmax(0, 1fr) auto;
  height: 4.85cqw;
  padding: 0 1.1cqw 0 0.5cqw;
  font: 700 3.5cqw/1 'Exo 2';
  border-radius: 0.8cqw;
  background: #9992e012;
}
li:first-child {
  --medal: var(--yellow);
  background: linear-gradient(95deg, #ffdb4621, #ffad3310);
}
li:nth-child(2) {
  --medal: #c1d9ff;
}
li b {
  text-align: center;
  color: #17122c;
  background: var(--medal);
  border-radius: 0.55cqw;
  font: italic 900 3cqw/3.55cqw 'Exo 2';
  transform: skew(-7deg);
}
.pilot {
  display: flex;
  align-items: center;
  gap: 1.35cqw;
}
.pilot span {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pilot svg {
  flex: none;
  width: 3.3cqw;
  height: 2.8cqw;
  color: #a49ec9;
}
li strong {
  font: italic 900 3.65cqw/1 'Exo 2';
  color: var(--medal);
  font-variant-numeric: tabular-nums;
}
li.winner {
  box-shadow: inset 0 0 0 0.28cqw #ffe46d94;
}
p {
  margin: 2cqw 0 0;
  max-width: 37cqw;
  font: 500 3.8cqw/1.2 'Barlow Condensed';
  color: #cdc8e5;
}
@media (prefers-reduced-motion: no-preference) {
  .winner {
    animation: win 0.65s ease-out;
  }
  @keyframes win {
    from {
      background: #ffdf5070;
      transform: translateY(0.85cqw);
    }
    to {
      transform: translateY(0);
    }
  }
}
</style>
