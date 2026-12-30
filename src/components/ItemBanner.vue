<script setup lang="ts">
import { computed } from 'vue'
import { itemColors, timing } from '../../shared/items'
import { iconUrl } from '../game/itemArt'
import { drivers, snapshot } from '../session'

const banner = computed(() => {
  const s = snapshot.value
  if (!s) return
  const { shell, swap, active } = s.items
  const t = s.elapsed
  const name = (i: number) => drivers.value[i]?.name ?? ''
  if (swap)
    return {
      icon: 'swap' as const,
      title: 'Échange royal',
      text: name(swap.source) + ' ⇄ ' + name(swap.target),
      value:
        swap.rank +
        'ᵉ → ' +
        (s.order[0] === swap.source ? '1ᵉʳ' : s.order.indexOf(swap.source) + 1 + 'ᵉ'),
      fraction: 1 - (t - swap.at) / timing.portal,
    }
  if (shell) {
    const flight = shell.outcome === 'flying'
    const blocked = shell.outcome === 'blocked'
    const left = Math.max(0, shell.at + timing.flight + (flight ? 0 : timing.freeze) - t)
    return {
      icon: blocked ? ('shield' as const) : ('shell' as const),
      title: flight ? 'Carapace en approche' : blocked ? 'Bouclier activé' : 'Kart immobilisé',
      text: flight ? name(shell.source) + ' vise ' + name(shell.target) : name(shell.target),
      value: blocked ? 'Paré !' : left.toFixed(1).replace('.', ',') + ' s',
      fraction: left / (flight ? timing.flight : timing.freeze),
    }
  }
  const id = s.camera.shot?.id ?? s.focus
  if (id == null || !active[id]) return
  const a = active[id]
  if (a.jump && a.jump + timing.landing > t)
    return {
      icon: 'trap' as const,
      title: 'Caisse piège',
      text: name(id),
      value: a.jump > t ? 'En vol !' : 'Au sol !',
      fraction: (a.jump + timing.landing - t) / (timing.jump + timing.landing),
    }
  if (a.block && a.block > t)
    return {
      icon: 'shield' as const,
      title: 'Bouclier activé',
      text: name(id),
      value: 'Paré !',
      fraction: (a.block - t) / 0.55,
    }
  for (const kind of ['shield', 'magnet'] as const) {
    const left = (a[kind] ?? 0) - t
    if (left > 0)
      return {
        icon: kind,
        title: kind === 'shield' ? 'Bouclier' : 'Aimant à turbos',
        text: name(id),
        value: Math.ceil(left) + ' s',
        fraction: left / timing[kind],
      }
  }
})
</script>

<template>
  <div
    v-if="banner"
    :key="banner.title"
    class="ribbon"
    :data-item="banner.icon"
    :style="{ '--accent': itemColors[banner.icon] }"
  >
    <img :src="iconUrl(banner.icon)" alt="" />
    <div class="caption">
      <small>{{ banner.title }}</small>
      <b>{{ banner.text }}</b>
    </div>
    <strong>{{ banner.value }}</strong>
    <i :style="{ transform: 'scaleX(' + Math.min(1, Math.max(0, banner.fraction)) + ')' }"></i>
  </div>
</template>
<style scoped>
.ribbon {
  position: absolute;
  bottom: 3.3cqw;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 2.4cqw;
  width: max-content;
  max-width: 94cqw;
  background: linear-gradient(
    115deg,
    color-mix(in srgb, var(--accent) 24%, #100e27),
    #100c26 35%,
    #18122ff5
  );
  border: 0.35cqw solid color-mix(in srgb, var(--accent) 60%, #17142c);
  border-radius: 1.7cqw;
  padding: 1.8cqw 3cqw 2.4cqw 2.2cqw;
  box-shadow: 0 1.4cqw 2cqw #07071880;
  overflow: hidden;
  pointer-events: none;
}
img {
  width: 9.6cqw;
  height: 9.6cqw;
  image-rendering: pixelated;
  filter: drop-shadow(0 0.75cqw 0.15cqw #0e082a85);
}
.caption {
  min-width: 0;
}
small {
  font: 700 3.2cqw/1 'Barlow Condensed';
  letter-spacing: 0.22cqw;
  text-transform: uppercase;
  color: var(--accent);
}
b {
  font: 900 italic 4.65cqw/1.2 'Exo 2';
}
small,
b {
  display: block;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
strong {
  flex-shrink: 0;
  align-self: stretch;
  display: flex;
  align-items: center;
  padding-left: 2.4cqw;
  border-left: 1px solid #ffffff25;
  font: italic 900 4.6cqw/1 'Exo 2';
  color: var(--accent);
}
i {
  position: absolute;
  height: 0.75cqw;
  bottom: 0;
  left: 0;
  right: 0;
  background: var(--accent);
  transform-origin: left;
  box-shadow: 0 0 1.5cqw var(--accent);
}
@media (prefers-reduced-motion: no-preference) {
  .ribbon {
    animation: show 0.18s ease-out;
  }
  @keyframes show {
    from {
      opacity: 0;
      transform: translate(-50%, 25%) scale(0.91);
    }
  }
}
</style>
